// End-to-end checks for playback, illustrations and text contrast. Never use a personal export.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { stories } from '../core/stories.mjs';
import { soundtracks } from '../core/soundtracks.mjs';
import { contrast } from '../core/theme.mjs';

// Test resolved styles after entry animations settle. This catches a faded
// parent or a new translucent panel, even when the theme itself passes.
async function checkText(locator) {
  const samples = await locator.evaluateAll(nodes => nodes.map(node => {
    const style = getComputedStyle(node);
    let bg;
    let opacity = 1;
    for (let el = node; el; el = el.parentElement) {
      const parent = getComputedStyle(el);
      opacity *= Number(parent.opacity);
      if (!bg && parent.backgroundColor !== 'rgba(0, 0, 0, 0)') bg = parent.backgroundColor;
    }
    return { text: node.textContent.slice(0, 60), color: style.color, bg, opacity };
  }));
  assert.ok(samples.length);
  const hex = rgb => {
    assert.match(rgb, /^rgb\(/, 'Expected solid color');
    return '#' + rgb.match(/\d+/g).map(n => Number(n).toString(16).padStart(2, '0')).join('');
  };
  for (const { text, color, bg, opacity } of samples) {
    assert.ok(opacity >= 0.99, 'Faded text: ' + text);
    assert.ok(contrast(hex(color), hex(bg)) >= 7, 'Text contrast below 7:1 for ' + text);
  }
}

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
  const heard = new Set();
  // Give Chromium a same-origin page and byte ranges without opening any network ports.
  await page.route('**/*', async route => {
    const req = route.request();
    const name = new URL(req.url()).pathname.slice(1);
    if (name === 'demo.html') return route.fulfill({ contentType: 'text/html', body: demo });
    if (name === 'index.html') return route.fulfill({ contentType: 'text/html', body: readFileSync('site/index.html') });
    for (const track of Object.keys(soundtracks)) {
      if (name === 'assets/trilhas/' + track + '.svg')
        return route.fulfill({ contentType: 'image/svg+xml', body: readFileSync(name) });
      if (name === 'assets/trilhas/' + track + '.mp3') {
        heard.add(track);
        return route.fulfill({ contentType: 'audio/mpeg', body: readFileSync(name) });
      }
    }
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
  await page.waitForFunction(() => [...document.querySelectorAll('audio')].some(a => a.currentSrc.startsWith('blob:') && a.readyState >= 1));
  assert.ok((await page.locator('#transcript').textContent()).includes(soundtracks[story.soundtrack]));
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
  await checkText(water.locator('..').locator('span'));
  await page.locator('#transcript > summary').click();
  await checkText(page.locator('#transcript a'));

  // An explicitly supplied local track must replace the synth even without video or network.
  const music = 'data:audio/mpeg;base64,' + readFileSync('assets/trilhas/arcade.mp3', 'base64');
  const personal = stories({ ...story, clips: undefined, soundtrack: 'custom', music }, {});
  await page.route('https://wrapped.test/preview.html', route => route.fulfill({ contentType: 'text/html', body: personal }));
  await page.goto('https://wrapped.test/preview.html');
  await page.waitForFunction(() => [...document.querySelectorAll('audio')].some(a => a.readyState >= 1 && Math.abs(a.duration - 16) < 0.1));
  await play.click();
  await page.waitForFunction(() => [...document.querySelectorAll('audio')].some(a => !a.paused && a.currentTime > 0.3));

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('https://wrapped.test/index.html');
  await page.waitForSelector('.scenes li:not(.on) p');
  for (const viewport of [{ width: 1280, height: 720 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await checkText(page.locator('.scenes .n, .scenes h3, .scenes p, .note, .prompt pre, footer span'));
    await checkText(page.locator('.tracks button, .tracks time'));
    await checkText(page.locator('#prompt-text, .prompt-box button, .tabs button, .term .bar span'));
  }
  assert.equal(heard.size, 0, 'Music should only load on request');
  for (const track of Object.keys(soundtracks)) {
    const button = page.locator('[data-track="' + track + '"]');
    await button.click();
    await page.waitForFunction(name => {
      const active = document.querySelectorAll('.tracks [aria-pressed=true]');
      return active.length === 1 && active[0].dataset.track === name && parseFloat(active[0].style.getPropertyValue('--played')) > 0;
    }, track);
  }
  assert.equal(heard.size, Object.keys(soundtracks).length);
  await page.locator('.tracks [aria-pressed=true]').click();
  await page.waitForSelector('.tracks [aria-pressed=true]', { state: 'detached' });
  assert.deepEqual(errors, []);
  console.log('Animation, rotation, chapter navigation, share, offline illustrations, soundtracks and text contrast passed.');
} finally {
  await browser.close();
}
