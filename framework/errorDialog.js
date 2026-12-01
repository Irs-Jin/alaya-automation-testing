// Fails a test when the app shows its "Error Encountered" modal (e.g. "Report Format not found.")
// after a Post / Post & New click. Those clicks used to be followed by a fixed wait only, so the
// dialog sat on screen while the test still passed. Looks in every frame (the modal lives in the
// form iframe or the top page). Read-only: it never clicks anything.
async function readErrorDialog(page) {
  for (const frame of page.frames()) {
    const text = await frame.evaluate(() => {
      const title = [...document.querySelectorAll('*')].find(
        (e) => {
          if (e.children.length || !/^\s*Error Encountered\s*$/i.test(e.textContent || '')) return false;
          // the app keeps a hidden copy of this popup in the DOM: require it to really be on screen
          const r = e.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && r.left >= 0 && r.top >= 0 && r.left < innerWidth && r.top < innerHeight &&
            e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) &&
            // a previously dismissed popup lingers mid fade-out (opacity < 1): only a fully shown one counts
            ((x) => { let o = 1; for (; x; x = x.parentElement) o *= parseFloat(getComputedStyle(x).opacity); return o > 0.95; })(e);
        });
      if (!title) return null;
      // smallest ancestor that holds the whole dialog (title + message + OK), not the page
      let box = title;
      while (box.parentElement && !((box.innerText || '').includes('OK') && (box.innerText || '').length > 30)) box = box.parentElement;
      if ((box.innerText || '').length > 400) return '(message text not readable - see the failure screenshot)';
      return (box.innerText || '').replace(/\s+/g, ' ').replace(/Error Encountered\s*/i, '').replace(/\s*OK$/, '').trim();
    }).catch(() => null);
    if (text) return text;
  }
  return null;
}

// Polls ~2 s: the dialog appears a moment after the click.
async function assertNoErrorDialog(page, what = 'action', timeoutMs = 2000) {
  const end = Date.now() + timeoutMs;
  do {
    const msg = await readErrorDialog(page);
    if (msg) throw new Error(`"Error Encountered" dialog after ${what}: ${msg}`);
    await page.waitForTimeout(250);
  } while (Date.now() < end);
}

module.exports = { assertNoErrorDialog, readErrorDialog };
