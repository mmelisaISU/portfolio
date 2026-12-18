/**
 * Capture JPG screenshots of major museum-app screens.
 * Usage: node scripts/capture-screens.js
 * Requires: local server at http://localhost:3000 and playwright.
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.env.MUSEUM_URL || 'http://localhost:3000';
const OUT = path.join(__dirname, '..', 'screenshots');

const ADMISSION_DRAFT = {
  kind: 'admission',
  date: '2026-07-20',
  time: '11:00 AM',
  adults: 2,
  kids: 1,
  kidsFree: 0,
  firstName: 'Ada',
  lastName: 'Lovelace',
  email: 'ada@example.com'
};

const EVENT_DRAFT = {
  kind: 'event',
  eventId: 'e2',
  title: 'Still Life Intensive with Elise Marcin',
  dateLabel: 'Sat · Jul 18',
  time: '10:30',
  place: 'Studio A',
  priceLabel: '$85 · materials included',
  total: 85,
  adults: 1,
  kids: 0,
  kidsFree: 0
};

async function dismissModals(page) {
  await page.evaluate(() => {
    const modal = document.getElementById('modal');
    if (modal) modal.dataset.open = 'false';
    const eventDrawer = document.getElementById('event-drawer');
    if (eventDrawer) eventDrawer.dataset.open = 'false';
    const accountDrawer = document.getElementById('account-drawer');
    if (accountDrawer) accountDrawer.dataset.open = 'false';
    document.body.style.overflow = '';
  });
}

async function prepSession(page) {
  await page.goto(`${BASE}/#/home`, { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    try {
      sessionStorage.setItem('museum:welcome-seen', '1');
      sessionStorage.removeItem('museum:pending-purchase');
      sessionStorage.removeItem('museum:auth-return');
      sessionStorage.removeItem('museum:ticket-draft');
    } catch (_) {}
  });
  await dismissModals(page);
}

async function go(page, hash) {
  await page.evaluate((h) => { location.hash = h; }, hash);
  await page.waitForTimeout(600);
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(400);
}

async function shot(page, name, { fullPage = true } = {}) {
  const file = path.join(OUT, `${name}.jpg`);
  await page.screenshot({
    path: file,
    type: 'jpeg',
    quality: 88,
    fullPage
  });
  console.log('saved', path.basename(file));
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1
  });

  await prepSession(page);

  // 1. Home
  await go(page, '#/home');
  await dismissModals(page);
  await shot(page, '01-home');

  // 2. Browse works (exhibits)
  await go(page, '#/exhibits');
  await dismissModals(page);
  await shot(page, '02-browse-works');

  // 3. Artwork detail
  await go(page, '#/exhibit/ginevra');
  await dismissModals(page);
  await shot(page, '03-artwork-detail');

  // 4. Exhibitions list
  await go(page, '#/exhibitions');
  await dismissModals(page);
  await shot(page, '04-exhibitions');

  // 5. Exhibition detail
  await go(page, '#/exhibition/contemporary-visions');
  await dismissModals(page);
  await shot(page, '05-exhibition-detail');

  // 6. Interests
  await go(page, '#/interests');
  await dismissModals(page);
  await shot(page, '06-interests');

  // 7. Interest detail
  await go(page, '#/interest/Modern');
  await dismissModals(page);
  await shot(page, '07-interest-detail');

  // 8. Events
  await go(page, '#/events');
  await dismissModals(page);
  await shot(page, '08-events');

  // 9. Event drawer open
  await page.evaluate(() => {
    const btn = document.querySelector('[data-open-event]');
    if (btn) btn.click();
  });
  await page.waitForTimeout(700);
  await shot(page, '09-event-detail-drawer', { fullPage: false });
  await dismissModals(page);

  // 10. Map
  await go(page, '#/map');
  await dismissModals(page);
  await shot(page, '10-map');

  // 11. Map with room selected
  await go(page, '#/map/r2');
  await dismissModals(page);
  await shot(page, '11-map-gallery');

  // 12. Route login prompt (from map)
  await go(page, '#/map');
  await dismissModals(page);
  await page.evaluate(() => {
    const a = document.querySelector('a[href="#/route"]');
    if (a) a.click();
  });
  await page.waitForTimeout(700);
  await shot(page, '12-route-login-prompt', { fullPage: false });
  await dismissModals(page);

  // 13. Tickets login prompt
  await go(page, '#/tickets');
  await page.waitForTimeout(800);
  await shot(page, '13-tickets-login-prompt', { fullPage: false });

  // 14. Tickets purchase form (modal dismissed)
  await dismissModals(page);
  await page.waitForTimeout(300);
  await shot(page, '14-tickets-purchase');

  // 15. Payment — admission
  await page.evaluate((draft) => {
    sessionStorage.setItem('museum:ticket-draft', JSON.stringify(draft));
  }, ADMISSION_DRAFT);
  await go(page, '#/tickets/payment');
  await dismissModals(page);
  await page.waitForTimeout(400);
  await shot(page, '15-payment-admission');

  // 16. Payment — event
  await page.evaluate((draft) => {
    sessionStorage.setItem('museum:ticket-draft', JSON.stringify(draft));
  }, EVENT_DRAFT);
  await go(page, '#/tickets/payment');
  await dismissModals(page);
  await page.waitForTimeout(400);
  await shot(page, '16-payment-event');

  // 17. Profile / sign in
  await page.evaluate(() => {
    try { sessionStorage.removeItem('museum:ticket-draft'); } catch (_) {}
  });
  await go(page, '#/profile');
  await dismissModals(page);
  await shot(page, '17-profile-sign-in');

  // 18. Favorites / visit plan (empty)
  await go(page, '#/favorites');
  await dismissModals(page);
  await shot(page, '18-favorites');

  // 19. Mobile home (narrow viewport)
  await page.setViewportSize({ width: 390, height: 844 });
  await go(page, '#/home');
  await dismissModals(page);
  await shot(page, '19-home-mobile');

  // 20. Mobile map
  await go(page, '#/map');
  await dismissModals(page);
  await shot(page, '20-map-mobile');

  // 21. Mobile browse
  await go(page, '#/exhibits');
  await dismissModals(page);
  await shot(page, '21-browse-works-mobile');

  await browser.close();
  console.log('\nDone. Screenshots in', OUT);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
