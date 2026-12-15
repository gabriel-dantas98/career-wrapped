// A standalone document. User data is escaped into text nodes, never executable script.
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
      const max = Math.max(1, ...values);
      return '<div class="chart">' + values.map((n, i) => {
        const label = b.data.labels?.[i] ?? i + 'h';
        return `<div title="${esc(label)} · ${nf(n)}"><i style="height:${100 * n / max}%"></i>${esc(label)}</div>`;
      }).join('') + '</div>';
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

export function stories(script, sources) {
  const { year, scenes } = script;
  const missing = Object.keys(names).filter(k => sources[k] !== 'ok').map(k => names[k] + ' ainda não conectado ou sem dados');
  return `<!doctype html>
<html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Career Wrapped · ${year}</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#101014;color:white;font:clamp(16px,2.3vw,24px)/1.35 system-ui,sans-serif}
main{min-height:100svh;display:flex;flex-direction:column;justify-content:center;max-width:1100px;padding:clamp(14px,3vw,40px);margin:auto}
header,footer,.row,.chips,nav{display:flex;align-items:center;gap:12px;justify-content:space-between}
header,footer{font-size:15px;padding:14px 0}header b{letter-spacing:-.03em}
button,select{font:inherit;border:1px solid #ffffff45;border-radius:12px;background:#202026;color:white;padding:12px;cursor:pointer;max-width:52%}
button:last-child{background:#d5ef67;color:#141414}button:disabled{opacity:.4;cursor:default}
section{padding:clamp(20px,5vw,60px);border-radius:25px;overflow-wrap:anywhere;min-height:65svh}
section:not([hidden]){display:flex;flex-direction:column;justify-content:center;gap:clamp(10px,2vh,22px)}
h1{font:600 14px/1.4 monospace;text-transform:uppercase;letter-spacing:.1em;margin:0 0 1em}
h2,p{margin:0}h2,strong{font-size:clamp(29px,5vw,62px);letter-spacing:-.045em;line-height:1.07;text-wrap:balance}
strong{font-size:clamp(52px,11vw,142px);color:var(--accent)}small{font-size:.42em;letter-spacing:-.03em}
.row{border-top:1px solid;padding-top:10px;font-size:.9em}.row span:first-child{font-weight:bold}
.chips{flex-wrap:wrap;justify-content:start;gap:6px}.chips span{border:1px solid;border-radius:26px;font-size:.75em;padding:6px 12px}
.chart{height:120px;display:flex;gap:1%;text-align:center;font-size:clamp(8px,1.4vw,14px)}
.chart div{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:end}.chart i{background:var(--accent);border-radius:4px}
progress{display:block;width:100%;accent-color:#d5ef67;height:6px;margin-bottom:14px}
details{font-size:14px;color:#ccc}summary{cursor:pointer}
@media(max-width:520px){header,footer{font-size:13px}button,select{padding:12px 8px}.row{flex-wrap:wrap}.chart div:nth-child(even):nth-last-child(n+13){font-size:0}}
</style>
<main>
<header><b>Career Wrapped · ${year}</b><select aria-label="Escolha a cena">${scenes.map((s,i) => `<option>${i+1}. ${esc(s.kicker)}</option>`).join('')}</select></header>
<progress max="${scenes.length}" value="1" aria-label="Progresso"></progress>
${scenes.map((s,i) => `<section ${i ? 'hidden' : ''} style="background:${s.bg};color:${s.fg};--accent:${s.accent}">
<h1>${esc(s.kicker)}</h1>${s.blocks.map(block).join('')}</section>`).join('\n')}
<footer><output aria-live="polite"></output><nav><button>← Anterior</button><button>Próxima →</button></nav></footer>
<details><summary>Sobre os dados</summary>Fontes usadas · ${Object.keys(sources).filter(k => sources[k] === 'ok').map(k => names[k] ?? 'Resumo autorizado').join(', ')}. Comparações são estimativas. ${missing.join('. ')}</details>
</main>
<script>
const pages = [...document.querySelectorAll('section')];
const [prev, next] = document.querySelectorAll('button');
const menu = document.querySelector('select');
let current = 0;
function show(n) {
  current = Math.min(pages.length - 1, Math.max(0, n));
  pages.forEach((p,i) => p.hidden = i !== current);
  menu.selectedIndex = current;
  document.querySelector('progress').value = current + 1;
  document.querySelector('output').textContent = (current+1) + ' / ' + pages.length;
  prev.disabled = current === 0;
  next.textContent = current === pages.length - 1 ? 'Recomeçar' : 'Próxima →';
  scrollTo(0,0);
}
prev.onclick = () => show(current - 1);
next.onclick = () => show((current + 1) % pages.length);
menu.onchange = () => show(menu.selectedIndex);
onkeydown = e => {
  if (e.target === menu || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'ArrowRight') show(current + 1);
  if (e.key === 'ArrowLeft') show(current - 1);
};
let start;
ontouchstart = e => { start = e.touches[0]; };
ontouchend = e => {
  if (!start) return;
  const end = e.changedTouches[0], dx = start.clientX - end.clientX;
  if (Math.abs(dx) > Math.max(60, Math.abs(start.clientY - end.clientY))) show(current + Math.sign(dx));
};
show(0);
</script></html>`;
}
