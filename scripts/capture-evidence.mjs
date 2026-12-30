import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { startServer } from './static-server.mjs';

const evidenceDir = fileURLToPath(new URL('../docs/evidence/', import.meta.url));
await mkdir(evidenceDir, { recursive: true });
const chrome = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const server = await startServer('dist', 4319);
const browser = await chromium.launch({
  executablePath: chrome,
  headless: true,
  args: ['--enable-webgl', '--use-angle=swiftshader', '--ignore-gpu-blocklist'],
});

async function prepare(contextOptions) {
  const context = await browser.newContext(contextOptions);
  const page = await context.newPage();
  await page.goto(server.url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__ATTIC42__?.getSceneDebug()?.frames > 5, null, { timeout: 30000 });
  await page.waitForTimeout(700);
  return { context, page };
}

const desktop = await prepare({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
await desktop.page.screenshot({ path: `${evidenceDir}overview-a-1440.png` });
const states = {};
states.A = await desktop.page.evaluate(() => window.__ATTIC42__.getState());
await desktop.page.locator('#routeToggle').click();
await desktop.page.waitForTimeout(2700);
await desktop.page.screenshot({ path: `${evidenceDir}routes-a-1440.png` });
await desktop.page.locator('#routeToggle').click();
await desktop.page.waitForTimeout(2700);
for (const code of ['B', 'C']) {
  // Use the same state transition as the tab button, but suppress the toast so
  // the evidence still reads as a clean reference frame.
  await desktop.page.evaluate((value) => window.__ATTIC42__.setMode(value), code);
  await desktop.page.waitForTimeout(600);
  await desktop.page.screenshot({ path: `${evidenceDir}overview-${code.toLowerCase()}-1440.png` });
  states[code] = await desktop.page.evaluate(() => window.__ATTIC42__.getState());
}
states.scene = await desktop.page.evaluate(() => ({
  debug: window.__ATTIC42__.getSceneDebug(),
  canvas: (() => {
    const rect = document.querySelector('canvas').getBoundingClientRect();
    return { width: Math.round(rect.width), height: Math.round(rect.height) };
  })(),
}));
await desktop.context.close();

const mobile = await prepare({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await mobile.page.screenshot({ path: `${evidenceDir}overview-a-390.png` });
states.mobile = await mobile.page.evaluate(() => window.__ATTIC42__.getState());
await mobile.context.close();

await writeFile(`${evidenceDir}measurements.json`, `${JSON.stringify(states, null, 2)}\n`, 'utf8');
console.log(JSON.stringify({
  A: { valid: states.A.valid, passed: states.A.passed, budget: states.A.metrics.budget, path: states.A.metrics.pathLength, storage: states.A.metrics.storage },
  B: { valid: states.B.valid, passed: states.B.passed, budget: states.B.metrics.budget, path: states.B.metrics.pathLength, storage: states.B.metrics.storage },
  C: { valid: states.C.valid, passed: states.C.passed, budget: states.C.metrics.budget, path: states.C.metrics.pathLength, storage: states.C.metrics.storage },
  mobile: { valid: states.mobile.valid, passed: states.mobile.passed },
  scene: states.scene,
}, null, 2));

await browser.close();
await server.close();
