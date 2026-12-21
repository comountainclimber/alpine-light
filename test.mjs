import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { fishingLake } from './src/fish.js';
import { u } from './src/light.js';
// Interrupt the arc at dusk and verify the next daylight jump can start.
const scene = new Scene(),
  lake = fishingLake(scene);
lake.jump();
lake.update(0.8);
assert.ok(scene.children[0].children[0].position.y > 2);
u.night.value = 1;
lake.update(0.04);
assert.equal(scene.children[0].visible, false);
assert.ok(u.splash.value.w < 0);
u.night.value = 0;
lake.jump();
lake.update(0.8);
assert.ok(scene.children[0].visible);
lake.update(3);
assert.equal(scene.children[0].visible, false);
await mkdir('test-output', { recursive: true });
const browser = await chromium.launch({
  channel: process.env.BROWSER || 'chrome',
  args: ['--enable-unsafe-swiftshader'],
});
const errors = [];
const offline = new URL('index.html', import.meta.url).href;
async function demo(options, url) {
  const page = await browser.newPage(options);
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') {
      errors.push(m.text());
      console.log(m.text().slice(0, 1500));
    }
  });
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  if (url.startsWith('file:')) await page.context().setOffline(true);
  const response = await page.goto(url);
  if (url.startsWith('http')) assert.equal(response.status(), 200);
  await page.waitForSelector('input[aria-valuetext]');
  console.log('Loaded ' + url);
  return page;
}
async function shot(page, name, delay = 250) {
  await page.waitForTimeout(delay);
  await page.screenshot({ path: 'test-output/' + name + '.jpg', quality: 95 });
  console.log(name, await page.locator('#slider').getAttribute('aria-valuetext'));
}
const progress = async (page) => Number(await page.inputValue('#slider'));
try {
  const page = await demo({ viewport: { width: 1440, height: 900 } }, process.argv[2] || offline);
  assert.equal(await progress(page), 300);
  await shot(page, 'sunset');
  await page.click('#mode');
  await shot(page, 'night', 1150);
  assert.equal(await progress(page), 300);
  await page.mouse.move(588, 422);
  await page.mouse.wheel(0, 1200);
  await shot(page, 'night-late', 900);
  assert.ok((await progress(page)) > 870);
  await page.click('#mode');
  await shot(page, 'late', 1150);
  await page.keyboard.press('Home');
  await shot(page, 'jump', 590);
  await shot(page, 'early', 340);
  assert.equal(await progress(page), 0);
  await page.click('#play');
  await page.waitForTimeout(800);
  await page.click('#play');
  const paused = await progress(page);
  assert.ok(paused > 0);
  await page.waitForTimeout(250);
  assert.equal(await progress(page), paused);
  assert.equal(await page.locator('#audio,h1,.mark').count(), 0);
  if (await page.locator('#full').isVisible()) {
    await page.click('#full');
    await page.waitForFunction(() => !!document.fullscreenElement, null, { timeout: 3000 });
    await page.keyboard.press('f');
    await page.waitForFunction(() => !document.fullscreenElement);
  }
  const bounds = await page.locator('#slider').boundingBox();
  await page.mouse.move(bounds.x + 10, bounds.y + 18);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width * 0.56, bounds.y + 14, { steps: 10 });
  await page.mouse.up();
  assert.ok(Math.abs((await progress(page)) - 560) < 8);
  await page.setViewportSize({ width: 1650, height: 726 });
  await shot(page, 'wide', 1000);
  await page.keyboard.press('End');
  await shot(page, 'twilight', 900);
  assert.equal(await progress(page), 1000);
  await page.close();
  const mobile = await demo(
    { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
    process.argv[2] || offline,
  );
  await shot(mobile, 'mobile');
  await mobile.tap('#mode');
  await shot(mobile, 'mobile-night', 1200);
  const client = await mobile.context().newCDPSession(mobile);
  for (const [type, y] of [
    ['touchStart', 558],
    ['touchMove', 441],
    ['touchMove', 266],
    ['touchEnd', 0],
  ]) {
    await client.send('Input.dispatchTouchEvent', { type, touchPoints: y ? [{ x: 182, y }] : [] });
  }
  await mobile.waitForTimeout(800);
  assert.ok((await progress(mobile)) > 610);
  console.log('Touch swipe passed');
  await mobile.emulateMedia({ reducedMotion: 'reduce' });
  await mobile.keyboard.press('End');
  await shot(mobile, 'mobile-end', 400);
  assert.equal(await progress(mobile), 1000);
  assert.deepEqual(errors, []);
  console.log('Passed');
} finally {
  await browser.close();
}
