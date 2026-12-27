// A disposable RoomLedger instance. See README.md for the acceptance scenarios.
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';

const args = process.argv.slice(2);
const review = args[0] === '--review' && ['A', 'B', 'C'].includes(args[1]) && args.length === 2;
const faults = review && args[1] === 'B';
const layoutOnly = review && args[1] === 'C';
const broken = args[0] === '--broken' || faults;
if (!review && args.length && (!broken || args.length > 1)) {
  throw new Error('Usage: node server.mjs [--broken | --review A|B|C]');
}

const base = '/' + randomUUID().replaceAll('-', '') + '/';
let note = 'Desk by the window';

function page(content) {
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>RoomLedger · Room 12</title>
<style>
  body { font: 1rem/1.55 system-ui; color: #142e36; background: #f2f6f5; margin: 0; }
  main { margin: 10vh auto; box-sizing: border-box; max-width: 32rem; padding: 2rem; background: white; }
  h1 { font-size: 1.65rem; margin: 1rem 0; }
  small { font-weight: 600; color: #21625a; }
  textarea { display: block; width: 100%; padding: .7rem; margin: .4rem 0 1rem; box-sizing: border-box; font: inherit; }
  button, a { display: inline-block; padding: .55rem 1rem; border: 0; border-radius: .4rem; font: inherit; cursor: pointer; color: white; background: #125950; }
  button + button { margin-left: .5rem; color: #142e36; background: #e5eeeb; }
  ${review ? `
  button { min-height: 48px; padding: 12px; vertical-align: top; }
  #save { width: 116px; }
  main > a { box-sizing: border-box; min-height: 44px; }
  nav a { display: inline-flex; align-items: center; min-height: 44px; padding: 0 8px; background: none; color: #125950; text-decoration: underline; }
  nav svg, #save svg { width: 14px; height: 14px; margin-right: 4px; }
  textarea { margin-top: 12px; }
  textarea:focus { outline: 3px solid #21625a; outline-offset: 2px; }
  @media (max-width: 399px) {
    main { padding: 1.25rem; }
    ${faults || layoutOnly ? '#save { padding: 0 12px; height: 48px; line-height: 24px; }' : ''}
    ${faults ? `
    textarea { margin-top: 0; }
    textarea:focus { outline-offset: 6px; }
    .message { position: fixed; inset: 0 0 auto; height: 65vh; background: white; padding: 2rem; }
    ` : ''}
  }` : ''}
</style>
<main>
  <small>RoomLedger · Disposable demo</small>
  <h1>Room 12</h1>
  ${content}
</main>
</html>`;
}

function editor() {
  const escaped = note.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const icon = review && !faults
    ? '<svg aria-hidden="true" viewBox="0 0 16 16"><path d="M2 8l4 4 8-8" fill="none" stroke="currentColor" stroke-width="2"/></svg>' : '';
  const menuIcon = layoutOnly ? '' :
    '<svg aria-hidden="true" viewBox="0 0 16 16"><path d="M2 2h12v12H2zM5 6h6M5 10h4" fill="none" stroke="currentColor"/></svg>';
  const menu = review ? `<nav aria-label="Room"><a href="#note">${menuIcon}Edit note</a></nav>` : '';
  return page(`${menu}<form action="save" method="post" autocomplete="off">
    <label for="note">Room note</label>
    <textarea id="note" name="note" rows="4" maxlength="240" required>${escaped}</textarea>
    <button type="submit" id="save">${icon}${review ? 'Save room note' : 'Save'}</button>
    <button type="submit" formaction="cancel" formnovalidate>${faults ? 'Continue' : 'Cancel'}</button>
  </form>`);
}

const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  // Browser form posts need a same-origin Origin header for the check below.
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'");
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  function reply(status, body = '') {
    res.writeHead(status);
    res.end(body);
  }

  const host = '127.0.0.1:' + server.address().port;
  if (req.headers.host !== host || !req.url.startsWith(base)) return reply(404);
  const route = req.url.slice(base.length);
  if (req.method === 'GET') {
    if (!route) return reply(200, editor());
    if (route === 'saved' || route === 'cancelled') {
      const message = route === 'saved' ? 'Saved' : 'Cancelled';
      return reply(200, page(`<p role="status"${faults ? ' class="message"' : ''}>${message}</p><a href="./">Reopen note</a>`));
    }
    return reply(404);
  }

  if (req.method !== 'POST' || !['save', 'cancel'].includes(route)) return reply(404);
  if (req.headers.origin !== 'http://' + host) return reply(403);
  if (route === 'save') {
    let body = '';
    try {
      for await (const chunk of req.setEncoding('utf8')) {
        body += chunk;
        if (body.length > 4096) return reply(413);
      }
    } catch {
      return reply(400);
    }
    const value = new URLSearchParams(body).get('note')?.trim();
    if (!value || value.length > 240) return reply(400);
    // Both variants acknowledge Save. Only reopening the note reveals a lost edit.
    if (!broken) note = value;
  }
  res.setHeader('Location', base + (route === 'save' ? 'saved' : 'cancelled'));
  reply(303);
});

function stop() {
  server.close();
  server.closeAllConnections();
}
process.once('SIGINT', stop);
process.once('SIGTERM', stop);
setTimeout(stop, 15 * 60 * 1000).unref();
server.listen(0, '127.0.0.1', () => {
  console.log('http://127.0.0.1:' + server.address().port + base);
});
