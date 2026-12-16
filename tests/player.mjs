// End-to-end regression for the missing illustrations. Never use a personal export.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : { channel: 'chrome' }),
  args: ['--disable-webgl', '--disable-gpu'],
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  const demo = readFileSync('site/demo.html', 'utf8');
  const videoFiles = ['demo-portrait.mp4', 'demo-landscape.mp4'];
  let offline = false;
  // Give Chromium a same-origin page and byte ranges without opening any network ports.
  await page.route('**/*', async route => {
    const req = route.request();
    const name = new URL(req.url()).pathname.slice(1);
    if (name === 'demo.html') return route.fulfill({ contentType: 'text/html', body: demo });
    if (offline || !videoFiles.includes(name)) return route.abort();
    const mp4 = readFileSync('site/' + name);
    const range = req.headers().range?.match(/^bytes=(\d+)-(\d*)$/);
    if (!range) return route.fulfill({ contentType: 'video/mp4', body: mp4 });
    const start = Number(range[1]), end = range[2] ? Number(range[2]) : mp4.length - 1;
    return route.fulfill({ status: 206, contentType: 'video/mp4', body: mp4.subarray(start, end + 1),
      headers: { 'Content-Range': `bytes ${start}-${end}/${mp4.length}`, 'Accept-Ranges': 'bytes' } });
  });
  await page.goto('https://wrapped.test/demo.html');
  const video = page.locator('.screen video');
  const play = page.getByRole('button', { name: 'Reproduzir', exact: true });
  const picker = page.locator('select');
  await page.waitForFunction(() => document.querySelector('video')?.readyState >= 2);
  const story = await page.locator('#story').evaluate(node => JSON.parse(node.textContent));
  assert.equal(await picker.locator('option').count(), story.scenes.length);
  assert.ok(Math.abs(await video.evaluate(v => v.duration) - story.durationInFrames / story.fps) < 0.1);
  await play.click();
  await page.waitForFunction(() => {
    const v = document.querySelector('video');
    return !v.paused && v.currentTime > 2 && v.currentTime < 5;
  });
  // Measure pixels in the icon area only. A running clock or moving text is insufficient.
  const pixels = () => video.evaluate(v => {
    const canvas = document.createElement('canvas');
    canvas.width = 96;
    canvas.height = 54;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(v, 0, v.videoHeight * 0.2, v.videoWidth, v.videoHeight * 0.31, 0, 0, 96, 54);
    return Array.from(ctx.getImageData(0, 0, 96, 54).data);
  });
  const before = await pixels();
  const time = await video.evaluate(v => v.currentTime);
  await page.waitForFunction(t => document.querySelector('video').currentTime > t + 0.8, time);
  const after = await pixels();
  assert.ok(before.filter((value, i) => Math.abs(value - after[i]) > 35).length > 100, 'Icons did not move');
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.waitForFunction(t => {
    const v = document.querySelector('video');
    return v.videoWidth > v.videoHeight && !v.paused && v.currentTime >= t;
  }, time);
  await page.waitForFunction(() => document.querySelector('select').value === '1');
  await page.getByRole('button', { name: 'Pausar', exact: true }).click();
  await picker.selectOption(String(story.scenes.length - 1));
  await page.waitForFunction(() => {
    const v = document.querySelector('video');
    return v.currentTime > v.duration - 1 && !v.seeking;
  });
  await page.locator('.share').click();
  assert.ok(await page.locator('dialog').isVisible());

  // Broken MP4 and no WebGL at the same time must still give a complete animated story.
  offline = true;
  await page.reload();
  await page.waitForSelector('[data-art="totems"]');
  await play.click();
  await page.waitForFunction(() => document.querySelector('input[type=range]').valueAsNumber > 40);
  const mark = page.locator('[data-art="totems"] path').first();
  const transform = await mark.evaluate(el => el.parentElement.getAttribute('transform'));
  await page.waitForFunction(t => document.querySelector('[data-art="totems"] path').parentElement.getAttribute('transform') !== t, transform);
  await page.getByRole('button', { name: 'Pausar', exact: true }).click();
  for (const [index, scene] of story.scenes.entries()) {
    const art = scene.blocks.find(b => b.t === 'art');
    if (!art) continue;
    await picker.selectOption(String(index));
    await page.waitForSelector(`svg[data-art="${art.kind}"]`);
  }
  const tokens = story.scenes.findIndex(s => s.kicker === 'Tokens');
  await picker.selectOption(String(tokens));
  const water = page.locator('svg[data-water="monster"]');
  await water.waitFor();
  assert.equal(await water.locator('clipPath').count(), 2, 'Expected a full can and a partial can');
  assert.ok((await water.boundingBox()).width > 50);
  assert.deepEqual(errors, []);
  console.log('Animation, rotation, chapter navigation, share and offline illustrations passed.');
} finally {
  await browser.close();
}
