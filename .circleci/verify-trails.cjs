const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

async function main() {
  const artifacts = path.resolve('artifacts');
  fs.mkdirSync(artifacts, { recursive: true });
  fs.writeFileSync(path.join(artifacts, 'checkout-sha.txt'), `${require('node:child_process').execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()}\n`);

  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
    await page.goto(pathToFileURL(path.resolve('index.html')).href);

    const filters = page.locator('.filters button[data-filter]');
    const trails = page.locator('ul[aria-label="Demo trails"] > li');
    const visibleCount = async () => trails.evaluateAll(rows => rows.filter(row => !row.hidden).length);

    assert.equal(await visibleCount(), 3, 'default All shows three trails');
    assert.equal(await page.locator('[data-filter="all"]').getAttribute('aria-pressed'), 'true');
    await page.screenshot({ path: path.join(artifacts, 'all-initial.png'), fullPage: true });

    await page.getByRole('button', { name: 'All', exact: true }).focus();
    await page.keyboard.press('Tab');
    const openButton = page.getByRole('button', { name: 'Open', exact: true });
    assert.equal(await openButton.evaluate(element => element === document.activeElement), true, 'Tab from All focuses Open');
    assert.equal(await openButton.evaluate(element => element.matches(':focus-visible')), true, 'keyboard focus is visibly indicated');
    const focusStyle = await openButton.evaluate(element => getComputedStyle(element));
    assert.equal(focusStyle.outlineStyle, 'solid', 'focused button has a solid outline');
    assert.equal(focusStyle.outlineWidth, '3px', 'focused button has a stable three-pixel outline');

    await page.keyboard.press('Enter');
    assert.equal(await visibleCount(), 2, 'keyboard Open shows two trails');
    assert.equal(await page.locator('[data-filter="open"]').getAttribute('aria-pressed'), 'true');
    await page.screenshot({ path: path.join(artifacts, 'open.png'), fullPage: true });

    await page.keyboard.press('Tab');
    assert.equal(await page.getByRole('button', { name: 'Closed', exact: true }).evaluate(element => element === document.activeElement), true, 'Tab from Open focuses Closed');
    await page.keyboard.press('Space');
    assert.equal(await visibleCount(), 1, 'keyboard Closed shows one trail');
    assert.equal(await page.locator('[data-filter="closed"]').getAttribute('aria-pressed'), 'true');
    await page.screenshot({ path: path.join(artifacts, 'closed.png'), fullPage: true });

    await page.getByRole('button', { name: 'All', exact: true }).focus();
    await page.keyboard.press('Enter');
    assert.equal(await visibleCount(), 3, 'keyboard restored All shows three trails');
    assert.equal(await page.locator('[data-filter="all"]').getAttribute('aria-pressed'), 'true');
    await page.screenshot({ path: path.join(artifacts, 'all-restored.png'), fullPage: true });

    console.log('PASS All=3, keyboard Open=2, keyboard Closed=1, restored All=3; keyboard focus is visible and stable.');
    console.log(`Artifacts: ${artifacts}`);
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
