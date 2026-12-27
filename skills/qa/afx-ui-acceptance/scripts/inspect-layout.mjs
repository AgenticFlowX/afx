// Pass this self-contained function to page.evaluate on the current document.
// Return locations and measurements only. Never collect text, field values or images.
export function inspectLayout({ minPadding, minTarget, icons = [] } = {}) {
  for (const limit of [minPadding, minTarget]) {
    if (limit !== undefined && (!Number.isFinite(limit) || limit < 0)) {
      throw new TypeError('Layout limits must be non-negative CSS pixels');
    }
  }
  const findings = [];
  const visible = element => {
    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height || getComputedStyle(element).visibility !== 'visible') return false;
    for (let e = element; e; e = e.parentElement) {
      if (getComputedStyle(e).opacity === '0') return false;
    }
    return true;
  };
  const selector = 'a[href], button, input, select, textarea, [role="button"], [role="link"]';
  const controls = Array.from(document.querySelectorAll(selector));
  controls.forEach((el, index) => {
    if (!visible(el)) return;
    const box = el.getBoundingClientRect();
    const add = (issue, value) => findings.push({
      control: index, tag: el.localName, issue, value,
      bounds: [box.x, box.y, box.width, box.height].map(Math.round)
    });
    const size = Math.min(box.width, box.height);
    if (size < minTarget) add('small-target', size);
    if (box.left < -1 || box.right > document.documentElement.clientWidth + 1) {
      add('outside-width', document.documentElement.clientWidth);
    }
    if (el.clientWidth && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)) {
      add('overflow', [el.scrollWidth, el.scrollHeight]);
    }
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    if (x >= 0 && x < innerWidth && y >= 0 && y < innerHeight &&
        !el.matches(':disabled') && getComputedStyle(el).pointerEvents !== 'none') {
      const hit = document.elementFromPoint(x, y);
      if (hit && !el.contains(hit)) add('covered-centre', hit.localName);
    }
    if (!el.matches('button, [role="button"]') || minPadding === undefined) return;
    const range = document.createRange();
    const nodes = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let nearest = Infinity;
    while (nodes.nextNode()) {
      const node = nodes.currentNode;
      if (!node.textContent.trim() || node.parentElement.closest('svg, [hidden]')) continue;
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) {
        if (!r.width || !r.height) continue;
        nearest = Math.min(nearest, r.top - box.top, box.bottom - r.bottom, r.left - box.left, box.right - r.right);
      }
    }
    if (nearest < minPadding) add('tight-text', nearest);
  });
  icons.forEach((selector, rule) => {
    const targets = document.querySelectorAll(selector);
    if (!targets.length) findings.push({ rule, issue: 'missing-control' });
    targets.forEach((el, match) => {
      const found = Array.from(el.querySelectorAll('img, svg, [data-icon]')).some(icon =>
        visible(icon) && (icon.localName !== 'img' || icon.naturalWidth > 0));
      if (!found) findings.push({ rule, match, issue: 'check-icon' });
    });
  });
  return findings;
}
