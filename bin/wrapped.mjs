#!/usr/bin/env node
// One entry point for people and for any agent harness. Every step is a plain Node script, so the
// skill never depends on harness-specific tools. Run `wrapped help` for the commands.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { config } from '../core/lib.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [cmd = 'help', ...rest] = process.argv.slice(2);
const node = (file, args = rest) => execFileSync(process.execPath, ['--no-warnings', join(root, file), ...args], { stdio: 'inherit' });
const COLLECTORS = ['github', 'claude', 'codex', 'cursor', 'linkedin', 'luma'];

const HELP = `wrapped <comando> [--year=2026] [--out=.wrapped]
Sem --year, usa o ano atual; em janeiro, o ano que acabou de terminar.

  doctor     o que já dá pra coletar nesta máquina (fontes, login, variáveis)
  demo       usa números fictícios (examples/demo.json) no lugar do collect: testa sem conectar nada
  collect    roda os coletores e monta .wrapped/wrapped.json + stories HTML
             --talks=<URL>  --luma-ics=<arquivo|URL> (ou LUMA_ICS_URL)  --linkedin-export=<zip>
  theme      cores e referências: --colors="#ff2e88,roxo,ciano" | --preset=<nome>  --refs=geek2026|free|classic
             --list mostra os presets; --show mostra o tema atual com contraste
  copy       frases do vídeo: --show lista chaves e limites; --set chave="texto" (modo free)
  prepare    só o roteiro + trilha (.wrapped/video/props.json, music.wav)
  video      roteiro + trilha + render (.wrapped/wrapped.mp4)  --frames=0-90  --still=<frame>
             --short faz o corte de 30 s (.wrapped/wrapped-30s.mp4)
  review     um quadro por cena + checagens automáticas (.wrapped/review/)  --scene=0,3
  all        collect → video → review
`;

function doctor() {
  const cfg = config();
  const home = homedir();
  const has = (p) => existsSync(p);
  const sh = (c, a) => { try { return execFileSync(c, a, { stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim(); } catch { return null; } };
  const downloads = join(home, 'Downloads');
  const linkedinZip = has(downloads) && readdirSync(downloads).some((f) => /^(Basic_)?LinkedInDataExport.*\.zip$|^Complete_LinkedInDataExport/i.test(f));
  const rows = [
    ['node >= 22', Number(process.versions.node.split('.')[0]) >= 22, process.versions.node],
    ['GitHub (gh logado)', sh('gh', ['auth', 'status']) !== null || sh('gh', ['api', 'user', '--jq', '.login']) !== null, 'gh auth login'],
    ['Claude Code', has(join(home, '.claude', 'projects')), '~/.claude/projects'],
    ['Codex', has(join(home, '.codex')), '~/.codex'],
    ['Cursor', has(join(home, 'Library', 'Application Support', 'Cursor')) || has(join(home, '.cursor')), 'dados locais do Cursor'],
    ['Luma (LUMA_ICS_URL)', Boolean(process.env.LUMA_ICS_URL), 'link iCal do Luma'],
    ['LinkedIn (export em ~/Downloads)', linkedinZip, 'LinkedIn › Privacidade de dados › Obter cópia'],
    ['Tema escolhido', has(join(cfg.outDir, 'theme.json')), 'wrapped theme'],
    ['Dependências do vídeo', has(join(root, 'node_modules', 'remotion')), 'npm install'],
  ];
  for (const [name, ok, hint] of rows) console.log(`${ok ? '✓' : '·'} ${name.padEnd(34)} ${ok ? '' : hint}`);
}

async function copy() {
  const cfg = config();
  const { loadTheme } = await import('../core/theme.mjs');
  const { lines, COPY_KEYS, LIMITS } = await import('../core/copy.mjs');
  const file = join(cfg.outDir, 'theme.json');
  const theme = loadTheme(cfg);
  const metricsFile = join(cfg.outDir, 'wrapped.json');
  if (!existsSync(metricsFile)) { console.error('Rode "wrapped collect" antes.'); process.exit(1); }
  // Accepts both `--set key="text"` (two argv entries) and `--set=key=text`.
  const sets = rest.flatMap((a, i) => (a === '--set' ? [rest[i + 1] ?? ''] : a.startsWith('--set=') ? [a.slice(6)] : []));
  if (sets.length) {
    theme.copy ??= {};
    for (const s of sets) {
      const [k, ...v] = s.split('=');
      const text = v.join('=').replace(/^"|"$/g, '');
      const kind = k.split('.')[1];
      if (!COPY_KEYS.includes(k)) { console.error(`chave desconhecida: ${k}`); process.exit(1); }
      if (text.length > (LIMITS[kind] ?? 110)) { console.error(`${k}: ${text.length} caracteres, máximo ${LIMITS[kind] ?? 110}`); process.exit(1); }
      theme.copy[k] = text;
    }
    mkdirSync(cfg.outDir, { recursive: true });
    writeFileSync(file, JSON.stringify(theme, null, 2) + '\n');
    console.log(`${sets.length} frase(s) salvas. Elas valem em qualquer modo; rode "wrapped review" para ver.`);
  }
  const L = lines(JSON.parse(readFileSync(metricsFile, 'utf8')), theme);
  for (const k of COPY_KEYS) console.log(`${k.padEnd(14)} [máx ${String(LIMITS[k.split('.')[1]] ?? 110).padStart(3)}] ${L[k] ?? '—'}`);
}

switch (cmd) {
  case 'doctor': doctor(); break;
  case 'demo': {
    const cfg = config();
    mkdirSync(cfg.outDir, { recursive: true });
    writeFileSync(join(cfg.outDir, 'wrapped.json'), readFileSync(join(root, 'examples', 'demo.json')));
    console.log(`Dados fictícios em ${join(cfg.outDir, 'wrapped.json')}. Siga com "wrapped theme" e "wrapped review".`);
    break;
  }
  case 'collect':
    for (const c of COLLECTORS) { try { node(`collectors/${c}.mjs`); } catch { console.error(`[${c}] falhou; os outros seguem.`); } }
    node('core/build.mjs');
    break;
  case 'theme':
    if (rest.includes('--list')) {
      const { PRESETS } = await import('../core/theme.mjs');
      for (const [k, p] of Object.entries(PRESETS)) console.log(`${k.padEnd(10)} ${p.label}  ${p.colors.join(' ')}`);
    } else node('core/theme.mjs');
    break;
  case 'copy': await copy(); break;
  case 'prepare': node('video/prepare.mjs'); break;
  case 'video': node('video/render.mjs'); break;
  case 'review': node('video/review.mjs'); break;
  case 'all':
    for (const c of COLLECTORS) { try { node(`collectors/${c}.mjs`); } catch { console.error(`[${c}] falhou; os outros seguem.`); } }
    node('core/build.mjs'); node('video/render.mjs'); node('video/review.mjs');
    break;
  default: console.log(HELP);
}
