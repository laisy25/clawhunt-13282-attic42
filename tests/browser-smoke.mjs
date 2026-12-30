import assert from 'node:assert/strict';
import { mkdir, readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { startServer } from '../scripts/static-server.mjs';

const outDir = fileURLToPath(new URL('./out/', import.meta.url));
await mkdir(outDir, { recursive: true });
const chrome = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const server = await startServer('dist', 4318);
const browser = await chromium.launch({
  executablePath: chrome,
  headless: true,
  args: ['--enable-webgl', '--use-angle=swiftshader', '--ignore-gpu-blocklist'],
});

const checks = [];
function check(name, condition, detail = '') {
  checks.push({ name, ok: Boolean(condition), detail });
  if (!condition) throw new Error(`${name}${detail ? `: ${detail}` : ''}`);
}

async function ready(page) {
  await page.waitForFunction(() => window.__ATTIC42__?.hasScene() && window.__ATTIC42__.getSceneDebug()?.frames > 5, null, { timeout: 30000 });
  await page.waitForTimeout(500);
}

const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
  reducedMotion: 'no-preference',
});
const page = await context.newPage();
const messages = [];
const failedRequests = [];
const externalRequests = [];
page.on('console', (message) => {
  if (message.type() === 'error') messages.push(`console: ${message.text()}`);
  if (message.type() === 'pageerror') messages.push(`pageerror: ${message.text()}`);
});
page.on('pageerror', (error) => messages.push(`pageerror: ${error.message}`));
page.on('requestfailed', (request) => failedRequests.push(`${request.url()} ${request.failure()?.errorText}`));
page.on('request', (request) => {
  const url = new URL(request.url());
  if (url.origin !== 'http://127.0.0.1:4318') externalRequests.push(request.url());
});

const started = Date.now();
await page.goto(server.url, { waitUntil: 'networkidle' });
await ready(page);
const readyMs = Date.now() - started;
const canvasBox = await page.locator('canvas').boundingBox();
check('webgl canvas present', Boolean(canvasBox && canvasBox.width > 1000 && canvasBox.height > 700), JSON.stringify(canvasBox));
check('ready under 8 s', readyMs < 8000, `${readyMs} ms`);

let state = await page.evaluate(() => window.__ATTIC42__.getState());
check('mode A initial', state.mode === 'A');
check('mode A valid 9/9', state.valid === true && state.passed === 9 && state.totalChecks === 9, JSON.stringify({ valid: state.valid, passed: state.passed }));
check('mode A budget 12770', state.metrics.budget === 12770);
check('mode A path is 12.7 m', Math.abs(state.metrics.pathLength - 12.7) < 0.05, String(state.metrics.pathLength));
check('desk selected by default', state.selectedKey === 'desk');

const modeSnapshots = [];
for (const code of ['B', 'C', 'A']) {
  await page.evaluate((value) => window.__ATTIC42__.setMode(value), code);
  await page.waitForTimeout(250);
  state = await page.evaluate(() => window.__ATTIC42__.getState());
  modeSnapshots.push({ code: state.mode, valid: state.valid, passed: state.passed, budget: state.metrics.budget, items: state.items.length });
  check(`mode ${code} valid`, state.valid && state.passed === 9, JSON.stringify({ mode: state.mode, checks: state.checks.filter((c) => !c.ok) }));
}

const initial = await page.evaluate(() => window.__ATTIC42__.getState().items);
const desk = initial.find((item) => item.key === 'desk');
const projected = await page.evaluate(() => window.__ATTIC42__.projectPoint(2.7, 0.75, 6.025));
const canvasRect = await page.locator('canvas').boundingBox();
const deskScreen = { x: canvasRect.x + projected.x, y: canvasRect.y + projected.y };
await page.mouse.move(deskScreen.x, deskScreen.y);
await page.mouse.down();
await page.mouse.move(deskScreen.x + 56, deskScreen.y + 38, { steps: 8 });
await page.mouse.up();
await page.waitForTimeout(400);
state = await page.evaluate(() => window.__ATTIC42__.getState());
const movedDesk = state.items.find((item) => item.key === 'desk');
check('pointer drag moved desk', Math.abs(movedDesk.x - desk.x) > 0.05 || Math.abs(movedDesk.z - desk.z) > 0.05, JSON.stringify({ before: [desk.x, desk.z], after: [movedDesk.x, movedDesk.z] }));
await page.locator('#undoBtn').click();
await page.waitForTimeout(300);
state = await page.evaluate(() => window.__ATTIC42__.getState());
check('undo restores desk', Math.abs(state.items.find((item) => item.key === 'desk').x - desk.x) < 1e-9 && Math.abs(state.items.find((item) => item.key === 'desk').z - desk.z) < 1e-9);

await page.keyboard.press('r');
await page.waitForTimeout(250);
state = await page.evaluate(() => window.__ATTIC42__.getState());
check('R rotates selected desk', state.items.find((item) => item.key === 'desk').rot === 90, JSON.stringify(state.items.find((item) => item.key === 'desk')));
await page.keyboard.press('Control+z');
await page.waitForTimeout(250);
state = await page.evaluate(() => window.__ATTIC42__.getState());
check('Ctrl+Z restores rotation', state.items.find((item) => item.key === 'desk').rot === 0);

await page.evaluate(() => window.__ATTIC42__.setItem('wardrobe', 0.3, 0.95, 90));
await page.waitForTimeout(200);
state = await page.evaluate(() => window.__ATTIC42__.getState());
check('roof check catches tall wardrobe', state.checks.some((c) => c.id === 'roof' && c.ok === false), JSON.stringify(state.checks.find((c) => c.id === 'roof')));
await page.locator('#resetBtn').click();
await page.waitForTimeout(300);
state = await page.evaluate(() => window.__ATTIC42__.getState());
check('reset restores valid plan', state.valid && state.metrics.budget === 12770);

await page.evaluate(() => window.__ATTIC42__.setItem('coffee', 6.55, 3.55, 0));
await page.waitForTimeout(200);
state = await page.evaluate(() => window.__ATTIC42__.getState());
check('door swing check catches coffee table', state.checks.some((c) => c.id === 'reserved' && c.ok === false), JSON.stringify(state.checks.find((c) => c.id === 'reserved')));
await page.locator('#resetBtn').click();
await page.waitForTimeout(300);

await page.locator('#routeToggle').click();
await page.waitForTimeout(300);
state = await page.evaluate(() => window.__ATTIC42__.getState());
check('route overlay toggles on', state.routesVisible === true);
await page.screenshot({ path: `${outDir}desktop-routes.png` });
await page.locator('#routeToggle').click();
await page.waitForTimeout(150);

await page.locator('.view-chips [data-view="window"]').click();
await page.waitForTimeout(900);
state = await page.evaluate(() => window.__ATTIC42__.getState());
check('window camera preset switches', state.view === 'window');

await page.evaluate(() => window.__ATTIC42__.setMode('C'));
await page.waitForTimeout(250);
const downloadJsonPromise = page.waitForEvent('download');
await page.locator('#exportJson').click();
const downloadJson = await downloadJsonPromise;
const jsonPath = await downloadJson.path();
const exported = JSON.parse(await readFile(jsonPath, 'utf8'));
check('JSON export schema', exported.schema === 'attic42-layout/1' && exported.mode === 'C' && exported.items.length === 10, JSON.stringify({ schema: exported.schema, mode: exported.mode, items: exported.items.length }));
check('JSON export carries valid summary', exported.summary.valid === true && exported.summary.passedChecks === 9);

const downloadPngPromise = page.waitForEvent('download');
await page.locator('#exportPng').click();
const downloadPng = await downloadPngPromise;
const pngPath = await downloadPng.path();
const pngInfo = await stat(pngPath);
check('PNG export is a real image', pngInfo.size > 10000 && /\.png$/.test(downloadPng.suggestedFilename()), `${pngInfo.size} bytes ${downloadPng.suggestedFilename()}`);

await page.locator('.view-chips [data-view="overview"]').click();
await page.waitForTimeout(950);
await page.screenshot({ path: `${outDir}desktop-mode-c.png` });

const mobileContext = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  isMobile: true,
  hasTouch: true,
});
const mobile = await mobileContext.newPage();
const mobileErrors = [];
mobile.on('pageerror', (error) => mobileErrors.push(error.message));
mobile.on('console', (message) => {
  if (message.type() === 'error') mobileErrors.push(message.text());
});
await mobile.goto(server.url, { waitUntil: 'networkidle' });
await ready(mobile);
const mobileLayout = await mobile.evaluate(() => ({
  scrollWidth: document.documentElement.scrollWidth,
  innerWidth: window.innerWidth,
  topbar: document.querySelector('.topbar').getBoundingClientRect().toJSON(),
  rightPanel: document.querySelector('.right-panel').getBoundingClientRect().toJSON(),
  canvas: document.querySelector('canvas').getBoundingClientRect().toJSON(),
  state: window.__ATTIC42__.getState(),
}));
check('mobile has no horizontal overflow', mobileLayout.scrollWidth <= mobileLayout.innerWidth + 1, JSON.stringify(mobileLayout.scrollWidth));
check('mobile keeps WebGL and valid plan', mobileLayout.state.valid && mobileLayout.canvas.height > 300, JSON.stringify(mobileLayout.state.metrics));
check('mobile hides the side plan but keeps inspector sheet', mobileLayout.rightPanel.width > 350 && mobileLayout.rightPanel.bottom <= 844 && mobileLayout.rightPanel.top > 380, JSON.stringify(mobileLayout.rightPanel));
await mobile.screenshot({ path: `${outDir}mobile-390.png` });
await mobile.locator('#modeTabs [data-mode="B"]').click();
await mobile.waitForTimeout(750);
const mobileState = await mobile.evaluate(() => ({
  ...window.__ATTIC42__.getState(),
  activeTab: document.querySelector('#modeTabs .mode-tab.active')?.dataset.mode,
}));
check('mobile mode switch works', mobileState.mode === 'B' && mobileState.valid && mobileState.activeTab === 'B');
await mobile.screenshot({ path: `${outDir}mobile-mode-b.png` });

check('no JS/page errors on desktop', messages.length === 0, messages.join(' | '));
check('no JS/page errors on mobile', mobileErrors.length === 0, mobileErrors.join(' | '));
check('no external requests', externalRequests.length === 0, externalRequests.join(' | '));
check('no failed requests', failedRequests.length === 0, failedRequests.join(' | '));

const summary = {
  readyMs,
  modeSnapshots,
  checks: checks.length,
  passed: checks.filter((c) => c.ok).length,
  errors: messages,
  mobileErrors,
  failedRequests,
  externalRequests,
};
console.log(JSON.stringify(summary, null, 2));
await browser.close();
await server.close();
