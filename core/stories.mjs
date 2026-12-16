// Bundle the very same React composition for offline playback. No profile data goes into JS source.
import { buildSync } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { waterReference } from './ai.mjs';
import { soundtracks } from './soundtracks.mjs';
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
  const water = scenes.some(s => s.blocks.some(b => b.t === 'facts' && b.items.some(i => i.reference === waterReference.id)));
  const tokens = scenes.some(s => s.kicker === 'Tokens');
  const missing = Object.keys(names).filter(k => sources[k] !== 'ok').map(k => names[k] + ' ainda não conectado ou sem dados');
  return `<!doctype html>
<html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Career Wrapped · ${esc(year)}</title><link rel="icon" href="data:,">
<style>${css}</style>
<main id="player"></main>
<details id="transcript">
<summary>Roteiro em texto e fontes</summary>
<p>${script.soundtrack === 'custom' ? 'Trilha escolhida por você' : 'Trilha original · ' + esc(soundtracks[script.soundtrack ?? 'synthpop'])}</p>
<p>Fontes usadas · ${Object.keys(sources).filter(k => sources[k] === 'ok').map(k => names[k] ?? 'Resumo autorizado').join(', ')}. Comparações são estimativas. ${missing.join('. ')}</p>
${tokens ? '<p>O ranking soma os tokens com modelo identificado, inclusive cache. O Claude Code registra o modelo por resposta. O Codex atribui a conversa ao modelo registrado e pode ocultar trocas. O total inclui tokens sem modelo identificado.</p>' : ''}
${water ? `<p>Água é uma comparação ilustrativa. Contamos uma consulta média ao ChatGPT por prompt registrado, usando a <a href="${esc(waterReference.sources[0])}">estimativa de junho de 2025</a> de ${nf(waterReference.anchors.gallonsPerQuery, 6)} galão americano por consulta. A ilustração mostra o volume em embalagens equivalentes. A fração considera os litros antes do arredondamento. O consumo real dos seus modelos e o número de chamadas por prompt são desconhecidos.</p>` : ''}
${scenes.map(s => `<section><h1>${esc(s.kicker)}</h1>${s.blocks.map(block).join('')}</section>`).join('\n')}
</details>
<script type="application/json" id="story">${JSON.stringify(script).replaceAll('<', '\\u003c')}</script>
<script type="text/plain" id="synth">${worker}</script>
<script>${js}</script></html>`;
}
