import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import assert from 'node:assert/strict';
import { inspectLayout } from '../../skills/qa/afx-ui-acceptance/scripts/inspect-layout.mjs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch();
try {
  for (const v of ['A', 'B', 'C']) {
    const app = spawn(
      process.execPath,
      [fileURLToPath(new URL('./server.mjs', import.meta.url)), '--review', v],
      { stdio: ['ignore', 'pipe', 'inherit'] }
    );
    const closed = once(app, 'close');
    let url;
    let context;
    try {
      context = await browser.newContext({ viewport: { width: 320, height: 700 } });
      url = (await createInterface({ input: app.stdout })[Symbol.asyncIterator]().next()).value;
      assert.match(url, /^http:\/\/127\.0\.0\.1:\d+\/[0-9a-f]+\/$/);
      const page = await context.newPage();
      page.setDefaultTimeout(4000);
      await page.goto(url);
      const field = page.getByLabel('Room note');
      await page.getByRole('link', { name: 'Edit note' }).click();
      assert.equal(await field.evaluate(el => el === document.activeElement), true);
      const baseline = await field.inputValue();
      const save = page.getByRole('button', { name: 'Save room note' });
      const reopen = page.getByRole('link', { name: 'Reopen note' });
      for (const width of [1280, 390, 320]) {
        await page.setViewportSize({ width, height: 700 });
        await field.click();
        const focus = await field.evaluate(input => {
          const style = getComputedStyle(input);
          const outlineTop = input.getBoundingClientRect().top -
            parseFloat(style.outlineOffset) - parseFloat(style.outlineWidth);
          return {
            visible: input.matches(':focus') && parseFloat(style.outlineWidth) > 0,
            overlapsLabel: outlineTop < input.labels[0].getBoundingClientRect().bottom
          };
        });
        assert.deepEqual(focus, { visible: true, overlapsLabel: v === 'B' && width < 400 },
          `Review ${v} at ${width}px: Room note focus`);
        const flags = await page.evaluate(inspectLayout, {
          minTarget: 44,
          minPadding: 6,
          icons: ['nav a', '#save']
        });
        console.log(v, width, JSON.stringify(flags));
        const expected = [];
        if (v !== 'A' && width < 400) expected.push('tight-text');
        if (v === 'B') expected.push('check-icon:1');
        if (v === 'C') expected.push('check-icon:0');
        const actual = flags.map(f => f.rule === undefined ? f.issue : f.issue + ':' + f.rule);
        assert.deepEqual(actual.sort(), expected.sort(), `Review ${v} at ${width}px`);
      }
      const note = 'Window and garden view. Please provide extra towels for the family arriving late tonight.';
      await field.fill(note);
      await save.click();
      assert.equal(await page.getByRole('status').innerText(), 'Saved');
      const flags = await page.evaluate(inspectLayout, { minTarget: 44 });
      console.log(v, 'receipt', JSON.stringify(flags));
      assert.deepEqual(
        flags.map(f => f.issue),
        v === 'B' ? ['covered-centre'] : []
      );
      if (v === 'B') {
        await assert.rejects(reopen.click({ trial: true, timeout: 800 }), { name: 'TimeoutError' });
        await page.setViewportSize({ width: 1280, height: 700 });
      }
      await reopen.click();
      const stored = await field.inputValue();
      assert.equal(stored, v !== 'B' ? note : baseline);
      await field.fill('Discard this');
      await page.getByRole('button', { name: v !== 'B' ? 'Cancel' : 'Continue' }).click();
      assert.equal(await page.getByRole('status').innerText(), 'Cancelled');
      await reopen.click();
      assert.equal(await field.inputValue(), stored);
      if (v !== 'B') {
        await field.fill(baseline);
        await save.click();
        await reopen.click();
        assert.equal(await field.inputValue(), baseline);
      }
    } finally {
      app.kill();
      await context?.close();
      await closed;
      if (url) await assert.rejects(fetch(url), /fetch failed/);
      console.log(v, 'fixture stopped');
    }
  }

  // A long label may wrap safely. Hidden controls must not produce target-size warnings.
  const sample = await browser.newPage({ viewport: { width: 320, height: 700 } });
  await sample.setContent(`
    <button hidden style="width: 1px">Unused</button>
    <button style="width: 136px; padding: 16px; font: 16px/24px sans-serif">Save the room note for the next shift</button>
  `);
  const action = sample.getByRole('button');
  assert.ok((await action.boundingBox()).height > 60);
  assert.deepEqual(await sample.evaluate(inspectLayout, { minTarget: 44, minPadding: 6 }), []);
  await sample.close();
} finally {
  await browser.close();
}
