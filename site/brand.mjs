#!/usr/bin/env node
// Generates the logo, the README banner and the social preview from SVG, so the art stays
// reproducible and editable. Run: node site/brand.mjs  →  assets/logo.svg, assets/banner.svg, assets/social.png
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const C = { ink: '#0E0A1F', ink2: '#1A1036', pink: '#FF2E88', violet: '#7B2FF7', cyan: '#00E5FF', mint: '#7FE3D0', paper: '#F6F1FF', blue: '#2B44F0' };
const FONT = `font-family="'Space Grotesk','Inter','Helvetica Neue',Arial,sans-serif"`;
const f = (n) => Math.round(n * 10) / 10;

// Isometric box: base centre (x, y) on screen, footprint w, height h. Returns three shaded faces.
function box(x, y, w, h, color, shade = 1) {
  const dx = w * 0.866, dy = w * 0.5;
  const top = [[x, y - h - dy], [x + dx, y - h], [x, y - h + dy], [x - dx, y - h]];
  const left = [[x - dx, y - h], [x, y - h + dy], [x, y + dy], [x - dx, y]];
  const right = [[x, y - h + dy], [x + dx, y - h], [x + dx, y], [x, y + dy]];
  const pts = (p) => p.map(([a, b]) => `${f(a)},${f(b)}`).join(' ');
  return `<polygon points="${pts(left)}" fill="${color}" opacity="${0.78 * shade}"/>`
    + `<polygon points="${pts(right)}" fill="${color}" opacity="${0.55 * shade}"/>`
    + `<polygon points="${pts(top)}" fill="${color}" opacity="${shade}"/>`
    + `<polygon points="${pts(top)}" fill="#fff" opacity="0.18"/>`;
}

// A small isometric "city": one tower per month, tallest highlighted.
function city(cx, cy, size, values, colors) {
  const max = Math.max(...values);
  const out = [];
  const order = values.map((v, i) => ({ v, i, col: i % 4, row: Math.floor(i / 4) }))
    .sort((a, b) => (a.row + a.col) - (b.row + b.col)); // back to front
  for (const b of order) {
    const x = cx + (b.col - b.row) * size * 0.866 * 1.25;
    const y = cy + (b.col + b.row) * size * 0.5 * 1.25 - size;
    const h = 4 + (b.v / max) * size * 2.6;
    out.push(box(x, y, size * 0.62, h, b.v === max ? colors[0] : colors[1 + (b.i % (colors.length - 1))]));
  }
  return out.join('');
}

function mark(x, y, s) {
  // Rounded story card with progress bars and a tiny city: the logo.
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <rect x="0" y="0" width="120" height="120" rx="30" fill="url(#gMark)"/>
    <rect x="18" y="16" width="24" height="5" rx="2.5" fill="#fff"/><rect x="47" y="16" width="24" height="5" rx="2.5" fill="#fff" opacity=".55"/><rect x="76" y="16" width="24" height="5" rx="2.5" fill="#fff" opacity=".3"/>
    ${city(56, 74, 11, [3, 5, 4, 9, 6, 4, 7, 5], ['#fff', C.mint, C.cyan])}
  </g>`;
}

const defs = `<defs>
  <linearGradient id="gMark" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.pink}"/><stop offset=".55" stop-color="${C.violet}"/><stop offset="1" stop-color="${C.blue}"/></linearGradient>
</defs>`;

function hero(w, h) {
  const grid = Array.from({ length: 75 }, (_, i) =>
    `<rect x="${868 + i % 15 * 17}" y="${460 + Math.floor(i / 15) * 17}" width="14" height="14" rx="3" fill="#4516B9" opacity="${[.2,.45,.8,.55,1][(i * 7 + Math.floor(i / 7)) % 5]}"/>`
  ).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 1280 640">${defs}
  <rect width="1280" height="640" fill="#0c0c0e"/>
  ${mark(76, 76, .56)}
  <g ${FONT} font-weight="900" fill="#fafafa">
    <text x="160" y="125" font-size="47" letter-spacing="-2">career wrapped</text>
    <g font-size="106" letter-spacing="-5">
      <text x="70" y="290">Olha o que</text>
      <text x="70" y="397">você</text>
      <text x="70" y="504" fill="#d5ed67">construiu.</text>
    </g>
    <rect x="834" y="35" width="320" height="570" rx="55" fill="#f664a6" stroke="#39383d" stroke-width="10"/>
    <rect x="946" y="56" width="96" height="23" rx="12" fill="#131217"/>
    ${box(988,180,48,51,C.cyan)}
    <g transform="translate(907 238) rotate(-15)"><rect x="-35" y="-35" width="70" height="70" rx="17" fill="#6620d6"/><path d="M-19 -13L-5 0L-19 13M2 13H20" stroke="white" stroke-width="6" fill="none"/></g>
    <g transform="translate(1080 226) rotate(10)" stroke="#ff7320" stroke-width="16"><path d="M0 -40V40M-34 -20L34 20M-34 20L34 -20"/></g>
    <text x="994" y="389" font-size="108" text-anchor="middle" letter-spacing="-6" fill="#4319bc">2026</text>
    ${grid}
  </g></svg>\n`;
}

const logo = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 120 120">${defs}${mark(0, 0, 1)}</svg>\n`;

mkdirSync(join(root, 'assets'), { recursive: true });
writeFileSync(join(root, 'assets', 'logo.svg'), logo);
writeFileSync(join(root, 'assets', 'banner.svg'), hero(1280, 640));
// The README and the social preview share one source of truth.
execFileSync('inkscape', [join(root, 'assets', 'banner.svg'), '--export-filename=' + join(root, 'assets', 'social.png')]);
console.log('assets/logo.svg, assets/banner.svg, assets/social.png');
