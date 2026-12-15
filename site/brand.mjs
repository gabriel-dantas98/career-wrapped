#!/usr/bin/env node
// Generates the logo, the README banner and the social preview as plain SVG, so the art stays
// reproducible and editable. Run: node site/brand.mjs  →  assets/logo.svg, assets/banner.svg, assets/social.svg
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

const MONTHS = [40, 60, 80, 100, 220, 120, 90, 70, 110, 100, 130, 80];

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
  <radialGradient id="gBg" cx=".72" cy=".35" r=".9"><stop offset="0" stop-color="#2A1260"/><stop offset=".55" stop-color="${C.ink2}"/><stop offset="1" stop-color="${C.ink}"/></radialGradient>
  <linearGradient id="gFloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.violet}" stop-opacity="0"/><stop offset="1" stop-color="${C.cyan}" stop-opacity=".35"/></linearGradient>
  <linearGradient id="gCardA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.blue}"/><stop offset="1" stop-color="#1B2BB8"/></linearGradient>
  <linearGradient id="gCardB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#12082A"/><stop offset="1" stop-color="#0A0618"/></linearGradient>
  <linearGradient id="gCardC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.pink}"/><stop offset="1" stop-color="#C21566"/></linearGradient>
  <filter id="shadow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="24" stdDeviation="22" flood-color="#000" flood-opacity=".55"/></filter>
</defs>`;

function floor(w, h, y0) {
  // Perspective grid that fades into the horizon: the same floor the video uses.
  const lines = [];
  for (let i = -14; i <= 14; i++) lines.push(`<line x1="${w / 2 + i * 26}" y1="${y0}" x2="${w / 2 + i * 150}" y2="${h}" stroke="${C.cyan}" stroke-opacity=".22"/>`);
  for (let k = 0; k < 7; k++) { const y = y0 + (h - y0) * (k / 6) ** 1.8; lines.push(`<line x1="0" y1="${f(y)}" x2="${w}" y2="${f(y)}" stroke="${C.cyan}" stroke-opacity="${f(0.08 + k * 0.03)}"/>`); }
  return `<rect x="0" y="${y0}" width="${w}" height="${h - y0}" fill="url(#gFloor)"/>${lines.join('')}`;
}

function bars(x, y, w, n, active) {
  const gap = 5, bw = (w - gap * (n - 1)) / n;
  return Array.from({ length: n }, (_, i) => `<rect x="${f(x + i * (bw + gap))}" y="${y}" width="${f(bw)}" height="4" rx="2" fill="#fff" opacity="${i < active ? 1 : 0.3}"/>`).join('');
}

function card(x, y, rot, fill, inner) {
  return `<g transform="translate(${x} ${y}) rotate(${rot})" filter="url(#shadow)">
    <rect x="-110" y="-195" width="220" height="390" rx="26" fill="${fill}"/>
    <rect x="-110" y="-195" width="220" height="390" rx="26" fill="none" stroke="#fff" stroke-opacity=".12"/>
    ${inner}
  </g>`;
}

function hero(w, h, { title = true } = {}) {
  const cards = [
    card(w - 500, h / 2 + 20, -10, 'url(#gCardA)', `${bars(-88, -175, 176, 6, 1)}
      <text x="-88" y="-140" ${FONT} font-size="11" letter-spacing="2.5" font-weight="700" fill="${C.mint}">CAREER WRAPPED</text>
      <text x="-92" y="60" ${FONT} font-size="78" font-weight="700" fill="${C.mint}" letter-spacing="-3">2026</text>
      <text x="-88" y="100" ${FONT} font-size="15" font-weight="700" fill="#fff">Mais plot twist que</text>
      <text x="-88" y="120" ${FONT} font-size="15" font-weight="700" fill="#fff">o final de Stranger Things.</text>`),
    card(w - 300, h / 2 - 10, 3, 'url(#gCardB)', `${bars(-88, -175, 176, 6, 3)}
      <text x="-88" y="-140" ${FONT} font-size="11" letter-spacing="2.5" font-weight="700" fill="${C.cyan}">CONTRIBUIÇÕES</text>
      <text x="-90" y="-80" ${FONT} font-size="56" font-weight="700" fill="${C.cyan}" letter-spacing="-2">1.200</text>
      ${city(0, 20, 15, MONTHS, [C.pink, C.mint, C.violet, C.cyan])}
      <text x="-88" y="150" ${FONT} font-size="14" font-weight="700" fill="#fff">Maio foi seu pico.</text>`),
    card(w - 110, h / 2 + 40, 12, 'url(#gCardC)', `${bars(-88, -175, 176, 6, 5)}
      <text x="-88" y="-140" ${FONT} font-size="11" letter-spacing="2.5" font-weight="700" fill="#2A0016">TOKENS</text>
      ${[0, 1, 2, 3, 4, 5].map((i) => box(10, 70 - i * 24, 34, 22, i === 5 ? '#fff' : '#FFD1E6')).join('')}
      <text x="-88" y="150" ${FONT} font-size="30" font-weight="700" fill="#2A0016" letter-spacing="-1">687 m</text>
      <text x="-88" y="172" ${FONT} font-size="12" font-weight="600" fill="#2A0016">de papel A4 empilhado</text>`),
  ];
  const text = title ? `${mark(80, 150, 0.78)}
    <text x="80" y="300" ${FONT} font-size="76" font-weight="700" fill="${C.paper}" letter-spacing="-3">career</text>
    <text x="80" y="372" ${FONT} font-size="76" font-weight="700" fill="url(#gMark)" letter-spacing="-3">wrapped</text>
    <text x="82" y="420" ${FONT} font-size="22" font-weight="500" fill="${C.paper}" opacity=".82">Seu ano de dev em um vídeo 3D, com trilha</text>
    <text x="82" y="450" ${FONT} font-size="22" font-weight="500" fill="${C.paper}" opacity=".82">própria e piadas com as referências geek de 2026.</text>
    <text x="82" y="520" ${FONT} font-size="15" font-weight="700" letter-spacing="1.5" fill="${C.cyan}">CLAUDE CODE · CODEX · CURSOR · GITHUB · LUMA · LINKEDIN</text>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${defs}
  <rect width="${w}" height="${h}" fill="url(#gBg)"/>
  ${floor(w, h, h * 0.68)}
  <circle cx="${w - 260}" cy="${h * 0.3}" r="210" fill="${C.violet}" opacity=".18"/>
  ${cards.join('\n')}
  ${text}
</svg>\n`;
}

const logo = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 120 120">${defs}${mark(0, 0, 1)}</svg>\n`;

mkdirSync(join(root, 'assets'), { recursive: true });
writeFileSync(join(root, 'assets', 'logo.svg'), logo);
writeFileSync(join(root, 'assets', 'banner.svg'), hero(1280, 640));
writeFileSync(join(root, 'assets', 'social.svg'), hero(1280, 640));
console.log('assets/logo.svg, assets/banner.svg, assets/social.svg');
