// Bundle the very same React composition for offline playback. No profile data goes into JS source.
import { buildSync } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { nf } from './analogies.mjs';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const names = { github: 'GitHub', claude: 'Claude Code', codex: 'Codex', cursor: 'Cursor', linkedin: 'LinkedIn', luma: 'Luma' };

function block(b) {
  switch (b.t) {
    case 'orb': return '';
    case 'art': {
      if (b.kind === 'totems') return chips(b.data.tools.map(t => names[t]));
      const values = b.data.values ?? b.data.hours;
      if (!values) return '';
      return '<details><summary>Valores do gráfico</summary>' +
        values.map((n, i) => row(b.data.labels?.[i] ?? i + 'h', nf(n))).join('') + '</details>';
    }
    case 'bars': return b.values.map((n, i) => row(b.labels[i], nf(n))).join('');
    case 'split': return b.parts.map(p => row(p.name, nf(p.pct) + '%')).join('');
    case 'heights': return b.bars.map(bar => row(bar.name, bar.label)).join('');
    case 'clock': return row(b.label, b.hour + 'h');
    case 'year': return `<strong>${esc(b.text)}</strong>`;
    case 'count': return `<strong>${esc(b.prefix)}${nf(b.to, b.decimals)} <small>${esc(b.unit)}</small></strong>`;
    case 'h1': return `<h2>${esc(b.text)}</h2>`;
    case 'quote': return `<h2>“${esc(b.text)}”</h2>`;
    case 'pre': case 'sub': return `<p>${esc(b.text)}</p>`;
    case 'lines': return b.items.map(item => `<p>${esc(item)}</p>`).join('');
    case 'chips': return chips(b.items);
    case 'facts': return b.items.map(it => row(it.v, it.l)).join('');
    case 'rows': return b.rows.map(r => row(r.a, r.b, r.c)).join('');
    case 'card': return `<h2>${esc(b.name)}</h2><p>${esc(b.who)}</p>` + b.cells.map(c => row(c.s, c.v, c.l)).join('');
    default: throw new Error('Bloco HTML desconhecido: ' + b.t);
  }
}
const chips = items => '<div class="chips">' + items.map(v => `<span>${esc(v)}</span>`).join('') + '</div>';
const row = (...items) => '<div class="row">' + items.map(v => `<span>${esc(v)}</span>`).join('') + '</div>';

let assets;
function bundle() {
  if (assets) return assets;
  const { outputFiles } = buildSync({
    absWorkingDir: fileURLToPath(new URL('../video/', import.meta.url)),
    entryPoints: ['src/StoryPlayer.tsx', 'music-worker.mjs'],
    bundle: true, write: false, outdir: 'dist', minify: true, format: 'iife', jsx: 'automatic',
    target: 'es2022', define: { 'process.env.NODE_ENV': '"production"' },
    loader: { '.woff2': 'dataurl', '.woff': 'dataurl' },
    legalComments: 'eof',
  });
  const asset = name => outputFiles.find(file => file.path.endsWith(name)).text;
  assets = { js: asset('StoryPlayer.js'), css: asset('StoryPlayer.css'), worker: asset('music-worker.js') };
  return assets;
}

export function stories(script, sources) {
  const { js, css, worker } = bundle();
  const { year, scenes } = script;
  const missing = Object.keys(names).filter(k => sources[k] !== 'ok').map(k => names[k] + ' ainda não conectado ou sem dados');
  return `<!doctype html>
<html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Career Wrapped · ${esc(year)}</title><link rel="icon" href="data:,">
<style>${css}</style>
<main id="player"></main>
<details id="transcript">
<summary>Roteiro em texto e fontes</summary>
<p>Fontes usadas · ${Object.keys(sources).filter(k => sources[k] === 'ok').map(k => names[k] ?? 'Resumo autorizado').join(', ')}. Comparações são estimativas. ${missing.join('. ')}</p>
${scenes.map(s => `<section><h1>${esc(s.kicker)}</h1>${s.blocks.map(block).join('')}</section>`).join('\n')}
</details>
<script type="application/json" id="story">${JSON.stringify(script).replaceAll('<', '\\u003c')}</script>
<script type="text/plain" id="synth">${worker}</script>
<script>${js}</script></html>`;
}
