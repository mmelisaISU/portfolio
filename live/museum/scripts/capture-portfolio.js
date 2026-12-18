/**
 * Capture clean single-viewport JPGs for the portfolio museum card.
 * Usage: node scripts/capture-portfolio.js
 */
const { chromium } = require('playwright');
const path = require('path');

const BASE = process.env.MUSEUM_URL || 'http://localhost:3000';
const OUT = process.env.PORTFOLIO_ASSETS || path.join(__dirname, '..', '..', '..', 'portfolio', 'assets');

const shots = [
  { hash: '#/home', file: 'museum-alternate-home.jpg' },
  { hash: '#/exhibitions', file: 'museum-alternate-exhibitions.jpg' },
  { hash: '#/tickets', file: 'museum-alternate-tickets.jpg' },
  { hash: '#/events', file: 'museum-alternate-events.jpg' },
];

async function dismiss(page) {
  await page.evaluate(() => {
    try {
      sessionStorage.setItem('museum:welcome-seen', '1');
    } catch (_) {}
    const modal = document.getElementById('modal');
    if (modal) modal.dataset.open = 'false';
    const drawer = document.getElementById('account-drawer');
    if (drawer) drawer.dataset.open = 'false';
    document.body.style.overflow = '';
  });
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();
  await page.goto(`${BASE}/#/home`, { waitUntil: 'networkidle' });
  await dismiss(page);
  await page.waitForTimeout(400);

  for (const s of shots) {
    await page.evaluate((h) => {
      location.hash = h;
    }, s.hash);
    await page.waitForTimeout(800);
    await page.waitForLoadState('networkidle').catch(() => {});
    await dismiss(page);
    await page.waitForTimeout(300);
    const dest = path.join(OUT, s.file);
    await page.screenshot({
      path: dest,
      type: 'jpeg',
      quality: 95,
      fullPage: false,
    });
    console.log('saved', dest);
  }

  await browser.close();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
