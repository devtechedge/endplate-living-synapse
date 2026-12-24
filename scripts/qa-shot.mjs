import { chromium } from '@playwright/test';
const url = process.argv[2] || 'http://127.0.0.1:4173/';
const out = process.argv[3] || 'docs/qa/desktop-first.png';
const width = Number(process.argv[4] || 1440);
const height = Number(process.argv[5] || 900);
const mobile = width < 600;
const browser = await chromium.launch({ headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
const page = await context.newPage();
const logs = [];
page.on('console', m => logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', e => logs.push(`[pageerror] ${e.message}`));
await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
try { await page.waitForFunction(() => document.querySelector('.app')?.getAttribute('data-ready') === 'true', null, { timeout: 30000 }); } catch (e) { logs.push('READY_TIMEOUT'); }
await page.waitForTimeout(Number(process.argv[6] || 2500));
await page.screenshot({ path: out });
console.log('READY', await page.locator('.app').getAttribute('data-ready'));
console.log('LOGS', logs.slice(0, 30).join('\n'));
await browser.close();
