#!/usr/bin/env node
// Theme: the person's favorite colors + which references the copy uses.
// Writes .wrapped/theme.json. Every scene color is derived from it with a WCAG contrast check,
// so any color the person picks still yields readable text.
//
//   wrapped theme --colors="#ff2e88,#7b2ff7,#00e5ff" --refs=geek2026
//   wrapped theme --preset=synthwave --refs=free
//   wrapped theme --show          # prints the current theme and contrast report
import themes from '../refs/themes.json' with { type: 'json' };
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { importFavorite, clearFavorite } from './favorite.mjs';
import { checkSoundtrack, savedSoundtrack } from './soundtracks.mjs';
import { config } from './lib.mjs';

export const PRESETS = {
  oceano: { label: 'Oceano (azul, turquesa, violeta)', colors: ['#2340FF', '#7FE3D0', '#4B32E0'] },
  synthwave: { label: 'Synthwave (rosa, roxo, ciano)', colors: ['#FF2E88', '#7B2FF7', '#00E5FF'] },
  terminal: { label: 'Terminal (verde fósforo, grafite, âmbar)', colors: ['#39FF88', '#1B2A24', '#FFB000'] },
  arrakis: { label: 'Arrakis (areia, laranja especiaria, azul)', colors: ['#E8A33D', '#C2410C', '#1D4ED8'] },
};

const NAMES = {
  azul: '#2340FF', 'azul-claro': '#38BDF8', turquesa: '#2DD4BF', ciano: '#00E5FF', verde: '#22C55E', 'verde-limao': '#A3E635',
  amarelo: '#FACC15', dourado: '#EAB308', laranja: '#F97316', vermelho: '#EF4444', rosa: '#FF2E88', pink: '#EC4899',
  roxo: '#7B2FF7', lilas: '#A78BFA', violeta: '#6D28D9', marrom: '#92400E', preto: '#111111', branco: '#F5F5F5', cinza: '#6B7280',
  blue: '#2340FF', green: '#22C55E', red: '#EF4444', purple: '#7B2FF7', pink2: '#EC4899', orange: '#F97316', yellow: '#FACC15', black: '#111111', white: '#F5F5F5',
};

// `geek` uses refs/<year>.json for whatever year is being wrapped; `geek2026` is kept as an alias.
export const REF_MODES = [...Object.keys(themes), 'geek', 'geek2026', 'free', 'classic'];

// ---------- color math ----------
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export function parseColor(c) {
  const s = String(c).trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (NAMES[s]) return NAMES[s];
  const m = s.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/);
  if (!m) return null;
  const h = m[1].length === 3 ? m[1].split('').map((x) => x + x).join('') : m[1];
  return `#${h.toUpperCase()}`;
}
const toRgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const toHex = (rgb) => `#${rgb.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
export function toHsl(hex) {
  const [r, g, b] = toRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
export function fromHsl(h, s, l) {
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return toHex([f(0), f(8), f(4)].map((v) => v * 255));
}
export function luminance(hex) {
  return toRgb(hex).map((c) => { const x = c / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; })
    .reduce((acc, v, i) => acc + v * [0.2126, 0.7152, 0.0722][i], 0);
}
export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
/** Moves fg lightness away from bg until the contrast ratio is reached. */
export function ensureContrast(fg, bg, min) {
  if (contrast(fg, bg) >= min) return fg;
  const [h, s, l] = toHsl(fg);
  // Try the more promising direction first, then the other one; keep the hue when possible.
  const dirs = luminance(bg) < 0.4 ? [1, -1] : [-1, 1];
  for (const d of dirs) {
    for (let i = 1; i <= 40; i++) {
      const c = fromHsl(h, s, clamp(l + d * i * 0.025));
      if (contrast(c, bg) >= min) return c;
    }
  }
  return contrast('#FFFFFF', bg) >= contrast('#000000', bg) ? '#FFFFFF' : '#000000';
}
const shade = (hex, l, sat) => { const [h, s] = toHsl(hex); return fromHsl(h, sat ?? Math.min(s, 0.85), l); };

// Decorations share one opacity budget so that even overlapping particles
// and shapes cannot wash out the type. Test the worst possible pixel.
function mix(a, b, amount) {
  const target = toRgb(b);
  return toHex(toRgb(a).map((v, i) => v + (target[i] - v) * amount));
}

function backdrop(bg, fg, decorOpacity) {
  return mix(bg, luminance(fg) > luminance(bg) ? '#FFFFFF' : '#000000', decorOpacity);
}

export const contrastLimits = { fg: 7, label: 7, display: 4.5, panelText: 7, panelLabel: 7, accent: 3 };

export const contrastNames = {
  fg: 'texto', label: 'rótulo', display: 'destaque', panelText: 'texto no cartão',
  panelLabel: 'rótulo no cartão', accent: 'cor de destaque sobre o fundo base',
};

export function sceneContrast({ bg, fg, label, display, panel, panelLabel, accent, decorOpacity }) {
  const worst = backdrop(bg, fg, decorOpacity);
  const onScene = color => Math.min(contrast(color, bg), contrast(color, worst));
  return { fg: onScene(fg), label: onScene(label), display: onScene(display),
    panelText: contrast(fg, panel), panelLabel: contrast(panelLabel, panel), accent: contrast(accent, bg) };
}

export function sceneColors(theme, i, tone = 'dark') {
  const cs = theme.colors;
  const base = cs[i % cs.length];
  const other = cs[(i + 1) % cs.length];
  const third = cs[(i + 2) % cs.length];
  const decorOpacity = 0.12;
  let bg, fg;
  if (tone === 'light') { bg = shade(base, 0.95, 0.6); fg = shade(base, 0.12); }
  else if (tone === 'vivid') { bg = shade(base, clamp(toHsl(base)[2], 0.35, 0.55)); fg = luminance(bg) > 0.35 ? shade(base, 0.08) : '#FFFFFF'; }
  else { bg = shade(base, 0.1, 0.55); fg = shade(base, 0.96, 0.4); }
  // Leave a little margin for video compression and color rounding.
  const text = contrastLimits.fg + 0.3;
  fg = ensureContrast(fg, bg, text);
  const dark = luminance(fg) > luminance(bg);
  const [h, sat, lightness] = toHsl(bg);
  for (let k = 1; contrast(fg, backdrop(bg, fg, decorOpacity)) < text && k <= 100; k++) {
    bg = fromHsl(h, sat, clamp(lightness + (dark ? -k : k) / 100));
  }
  const worst = backdrop(bg, fg, decorOpacity);
  const accent = ensureContrast(tone === 'vivid' ? shade(other, toHsl(other)[2]) : other, bg, contrastLimits.accent);
  const label = ensureContrast(accent, worst, contrastLimits.label + 0.3);
  const display = ensureContrast(accent, worst, contrastLimits.display + 0.3);
  // Solid tinted panels keep the same contrast regardless of what's moving underneath.
  const panel = dark ? mix(bg, '#FFFFFF', 0.08) : mix(bg, '#FFFFFF', 0.38);
  const panelLabel = ensureContrast(accent, panel, contrastLimits.panelLabel + 0.3);
  const palette = [accent, ensureContrast(third, bg, 1.8), ensureContrast(shade(base, 0.7), bg, 1.8)];
  return { bg, fg, accent, label, display, panel, panelLabel, decorOpacity, palette };
}

export function makeTheme({ colors, preset, refs = 'geek2026', name, soundtrack = 'auto' } = {}) {
  const parsed = (colors ? String(colors).split(/[,\s]+/).filter(Boolean).map(parseColor).filter(Boolean) : []);
  const fromPreset = PRESETS[preset]?.colors;
  const cs = parsed.length ? parsed : fromPreset ?? PRESETS.oceano.colors;
  // Fewer than 3 colors: add companions rotated around the color wheel from the first one.
  const extra = Array.from({ length: Math.max(0, 3 - cs.length) }, (_, i) => fromHsl((toHsl(cs[0])[0] + 140 + i * 90) % 360, 0.85, 0.55));
  const filled = [...cs, ...extra].slice(0, 4);
  return {
    name: name ?? (parsed.length ? 'suas cores' : preset ?? 'oceano'),
    colors: filled,
    ink: shade(filled[0], 0.06, 0.5),
    refs: REF_MODES.includes(refs) ? refs : 'geek2026',
    soundtrack: checkSoundtrack(soundtrack),
    copy: {},
  };
}

export function loadTheme(cfg) {
  const f = join(cfg.outDir, 'theme.json');
  return existsSync(f) ? { ...makeTheme(), ...JSON.parse(readFileSync(f, 'utf8')) } : makeTheme();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const cfg = config();
  const file = join(cfg.outDir, 'theme.json');
  const prev = loadTheme(cfg);
  prev.soundtrack = savedSoundtrack(prev.soundtrack);
  if (cfg.args.refs && !REF_MODES.includes(cfg.args.refs)) throw new Error('Use --refs=' + REF_MODES.join('|'));
  const theme = cfg.args.show || (!cfg.args.colors && !cfg.args.preset)
    ? { ...prev }
    : makeTheme({ colors: cfg.args.colors, preset: cfg.args.preset, refs: prev.refs });
  if (cfg.args.refs) theme.refs = cfg.args.refs;
  if (cfg.args.name) theme.name = cfg.args.name;
  if (!cfg.args.show) {
    const fileTrack = cfg.args['music-file'];
    if (fileTrack !== undefined && cfg.args.soundtrack !== undefined)
      throw new Error('Escolha apenas uma opção entre --soundtrack e --music-file.');
    theme.soundtrack = fileTrack !== undefined ? 'custom'
      : cfg.args.soundtrack !== undefined ? checkSoundtrack(cfg.args.soundtrack) : prev.soundtrack;
    theme.copy = prev.copy ?? {};
    theme.story = prev.story;
    theme.variant = cfg.args.variant ?? prev.variant;
    if (cfg.args.colors && !theme.colors.length) { console.error('Não entendi as cores. Use hex (#FF2E88) ou nomes (rosa, roxo, ciano).'); process.exit(1); }
    mkdirSync(cfg.outDir, { recursive: true });
    if (fileTrack !== undefined) importFavorite(cfg.outDir, fileTrack);
    writeFileSync(file, JSON.stringify(theme, null, 2) + '\n', { mode: 0o600 });
    if (prev.soundtrack === 'custom' && theme.soundtrack !== 'custom') clearFavorite(cfg.outDir);
  }
  console.log(`tema "${theme.name}": ${theme.colors.join(' ')} · referências: ${theme.refs} · trilha: ${theme.soundtrack}`);
  for (const tone of ['dark', 'vivid', 'light']) {
    const c = sceneColors(theme, 0, tone);
    console.log(`  ${tone} · fundo ${c.bg} · cartão ${c.panel}`);
    for (const [key, ratio] of Object.entries(sceneContrast(c))) {
      const color = key === 'panelText' ? c.fg : c[key];
      console.log(`    ${contrastNames[key]} ${color} · ${ratio.toFixed(2)}:1`);
    }
  }
}
