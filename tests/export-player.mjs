// Exercise file:// playback with the two real, fictional recordings from the site.
// The standalone player is moved away from the MP4s before opening it.
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import demo from '../examples/demo.json' with { type: 'json' };
import { recording as script } from '../examples/recording.mjs';
import { writePlayer } from '../video/delivery.mjs';

const browser = await chromium.launch({
  ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : { channel: 'chrome' }),
  args: ['--disable-webgl', '--disable-gpu'],
});
const dir = mkdtempSync(join(tmpdir(), 'wrapped players '));
try {
  copyFileSync('site/demo-portrait.mp4', join(dir, 'wrapped.mp4'));
  copyFileSync('site/demo-landscape.mp4', join(dir, 'wrapped-horizontal.mp4'));
  writePlayer(dir, script, demo.sources, true);
  mkdirSync(join(dir, 'alone'));
  renameSync(join(dir, 'wrapped.html'), join(dir, 'alone/recap.html'));

  for (const file of ['index.html', 'alone/recap.html']) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const failures = [];
    page.on('pageerror', e => failures.push(e.message));
    page.on('request', r => {
      if (/^https?:/.test(r.url())) failures.push(r.url());
    });
    await page.goto(pathToFileURL(join(dir, file)).href);
    await page.waitForFunction(() => document.querySelector('video')?.readyState >= 2);
    const video = page.locator('video');
    const protocol = file === 'index.html' ? 'file:' : 'blob:';
    assert.equal(await video.evaluate(v => new URL(v.currentSrc).protocol), protocol);
    // AAC padding can extend browser duration by a fraction of a frame.
    assert.ok(Math.abs(await video.evaluate(v => v.duration) - script.durationInFrames / script.fps) < 0.08);
    await page.getByRole('button', { name: 'Reproduzir', exact: true }).click();
    await page.waitForFunction(() => {
      const v = document.querySelector('video');
      return !v.paused && v.videoHeight > v.videoWidth && v.currentTime > 1 && v.currentTime < 5;
    });
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.waitForFunction(() => {
      const v = document.querySelector('video');
      return !v.paused && v.videoWidth > v.videoHeight && v.currentTime > 1;
    });
    assert.equal(await video.evaluate(v => new URL(v.currentSrc).protocol), protocol);
    await page.locator('select').selectOption(String(script.scenes.length - 1));
    await page.waitForFunction(() => {
      const v = document.querySelector('video');
      return !v.seeking && v.currentTime >= v.duration - 10.08;
    });
    await page.locator('.share').click();
    assert.ok(await page.locator('dialog').isVisible());
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Baixar badge em PNG' }).click(),
    ]);
    assert.equal(download.suggestedFilename(), 'career-wrapped-badge.png');
    const badge = readFileSync(await download.path());
    assert.equal(badge.toString('hex', 0, 8), '89504e470d0a1a0a');
    assert.deepEqual([badge.readUInt32BE(16), badge.readUInt32BE(20)], [1024, 1024]);
    assert.equal(badge[25], 6); // RGB with alpha
    assert.deepEqual(failures, []);
    await page.close();
    console.log(file + ' passed without WebGL or HTTP requests');
  }
} finally {
  await browser.close();
  rmSync(dir, { recursive: true, force: true });
}
