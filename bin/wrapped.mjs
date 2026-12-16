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

const HELP = `wrapped <comando> [--year=AAAA] [--out=.wrapped] [--profile=nome]

  doctor     o que já dá pra coletar nesta máquina (fontes, login, variáveis)
  demo       usa números fictícios (examples/demo.json) no lugar do collect: testa sem conectar nada
  collect    roda os coletores e monta .wrapped/wrapped.json + prévia HTML
             --sources=github,claude,codex,cursor,luma,linkedin (escolha as fontes da pessoa)
             --show-prompts permite mostrar o texto do prompt repetido na retrospectiva
             activity requer --profile e --activity-file com métricas já autorizadas
             --github-user=login --claude-dir=... --codex-dir=... --cursor-db=...
             --luma-ics=<arquivo>  --talks=<URL>  --linkedin-export=<zip>
             Luma com --profile exige --luma-ics ou --talks. LUMA_ICS_URL só vale sem perfil.
  theme      cores e referências: --colors="#ff2e88,roxo,ciano" | --preset=<nome>  --refs=comic|music|cinema|nerd|culture|geek|classic|free
             --soundtrack=auto|synthpop|disco|samba-rock|arcade escolhe a trilha
             --music-file=<arquivo> usa sua música local com FFmpeg
             --variant=nome alterna o relato sem trocar os dados
             --list mostra presets e trilhas. --show mostra o tema atual com contraste
  story      agregados para o modelo do agente. --plan=plano.json e depois --apply=texto.json
             --clear remove o plano e restaura as frases anteriores
  insights   cruzamentos mensais entre fontes do perfil
  copy       frases do vídeo: --show lista chaves e limites; --set chave="texto" (modo free)
  html       gera ou reutiliza os dois vídeos e monta index.html
             --standalone inclui wrapped.html com os dois MP4 embutidos
             --preview cria só preview.html, sem renderizar vídeos
  prepare    HTML, roteiro e trilha. Ritmo de prepare, video e review: --pace=relaxed|fast
  video      --format=vertical|horizontal|both  --frames=0-90  --still=<frame>
  export     gera HTML e os dois vídeos. --standalone cria também wrapped.html
             --force refaz os dois vídeos. --frames gera apenas clipes preview*.mp4
  review     um quadro por cena + checagens automáticas (.wrapped/review/)  --scene=0,3
  all        collect → export → review dos dois formatos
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
    ['Luma (LUMA_ICS_URL, sem perfil)', Boolean(process.env.LUMA_ICS_URL), 'link iCal do Luma'],
    ['LinkedIn (export em ~/Downloads)', linkedinZip, 'LinkedIn › Privacidade de dados › Obter cópia'],
    ['FFmpeg (música pessoal)', sh('ffmpeg', ['-version']) !== null, 'opcional para as trilhas do catálogo'],
    ['Tema escolhido', has(join(cfg.outDir, 'theme.json')), 'wrapped theme'],
    ['Dependências dos vídeos e do HTML', ['remotion', '@remotion/player', 'esbuild'].every(dep => has(join(root, 'node_modules', dep))), 'npm ci'],
  ];
  for (const [name, ok, hint] of rows) console.log(`${ok ? '✓' : '·'} ${name.padEnd(34)} ${ok ? '' : hint}`);
}

// Avoid including excerpts of private input in the terminal or agent transcript.
function readStoryFile(path) {
  const content = readFileSync(path, 'utf8');
  try { return JSON.parse(content); }
  catch { throw new Error('JSON inválido. Confira o arquivo local.'); }
}

function metricsFor(cfg) {
  const file = join(cfg.outDir, 'wrapped.json');
  if (!existsSync(file)) throw new Error('Rode "wrapped collect" antes.');
  const m = readStoryFile(file);
  if (m.profile !== cfg.profile || ((cfg.profile || cfg.args.year) && m.year !== cfg.year))
    throw new Error('Perfil ou ano incompatível com a coleta.');
  return m;
}

async function story() {
  const cfg = config();
  const { args, outDir } = cfg;
  const { loadTheme } = await import('../core/theme.mjs');
  const { brief, planId, compileStory } = await import('../core/story.mjs');
  const theme = loadTheme(cfg);
  const m = metricsFor(cfg);
  const actions = ['plan', 'apply', 'clear'].filter(key => args[key] !== undefined);
  if (actions.length > 1) throw new Error('Use uma etapa por vez.');
  const [action] = actions;
  if (action === 'clear' && args.clear !== true) throw new Error('Use --clear sem valor.');
  if (['plan', 'apply'].includes(action) && (typeof args[action] !== 'string' || !args[action].trim()))
    throw new Error('Informe o arquivo com --' + action + '=<caminho>.');
  let output;
  if (args.plan) {
    const plan = readStoryFile(args.plan);
    const id = planId(m, theme, plan);
    theme.story = { plan };
    output = { planId: id, slots: brief(m, theme).slots };
  } else if (args.apply) {
    if (!theme.story?.plan) throw new Error('Use wrapped story --plan primeiro.');
    const { planId, copy, avatar } = readStoryFile(args.apply) ?? {};
    theme.story = { plan: theme.story.plan, planId, copy, avatar };
    output = compileStory(m, theme, theme.story);
    // Previously approved stories can still be replayed with their original wording.
    if (/\?.*\?/.test(Object.values(output).join(' ')))
      throw new Error('Use no máximo uma pergunta em todo o roteiro.');
  } else if (args.clear === true) {
    delete theme.story;
    output = { cleared: true };
  } else {
    console.log(JSON.stringify(brief(m, theme), null, 2));
    return;
  }
  writeFileSync(join(outDir, 'theme.json'), JSON.stringify(theme, null, 2) + '\n', { mode: 0o600 });
  console.log(JSON.stringify(output, null, 2));
}

async function copy() {
  const cfg = config();
  const { loadTheme } = await import('../core/theme.mjs');
  const { lines, COPY_KEYS, LIMITS } = await import('../core/copy.mjs');
  const file = join(cfg.outDir, 'theme.json');
  const theme = loadTheme(cfg);
  const m = metricsFor(cfg);
  // Accepts both `--set key="text"` (two argv entries) and `--set=key=text`.
  const sets = rest.flatMap((a, i) => (a === '--set' ? [rest[i + 1] ?? ''] : a.startsWith('--set=') ? [a.slice(6)] : []));
  if (sets.length) {
    if (theme.story) throw new Error('Revise o texto com wrapped story --apply ou volte ao modo manual com wrapped story --clear.');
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
    writeFileSync(file, JSON.stringify(theme, null, 2) + '\n', { mode: 0o600 });
    console.log(`${sets.length} frase(s) salvas. Elas valem em qualquer modo; rode "wrapped review" para ver.`);
  }
  const L = lines(m, theme);
  for (const k of theme.story ? Object.keys(L) : COPY_KEYS) console.log(`${k.padEnd(14)} [máx ${String(LIMITS[k.split('.')[1]] ?? 110).padStart(3)}] ${L[k] ?? '—'}`);
}

function collect() {
  const cfg = config();
  const { args, profile, outDir, dataDir } = cfg;
  const selected = args.sources ? String(args.sources).split(',') : COLLECTORS;
  if (selected.some(key => key !== 'activity' && !COLLECTORS.includes(key))) throw new Error('Fonte inválida. Consulte wrapped help.');
  if (selected.includes('activity') && !profile) throw new Error('Use --profile com activity.');
  if (profile) {
    // A profile is an output namespace, never a way to impersonate a local login.
    if (!args.sources) throw new Error('Informe --sources para este perfil.');
    const inputs = { activity: 'activity-file', github: 'github-user', claude: 'claude-dir', codex: 'codex-dir', cursor: 'cursor-db', linkedin: 'linkedin-export', luma: 'luma-ics' };
    for (const key of selected) {
      if (key === 'luma' && args.talks) continue;
      if (typeof args[inputs[key]] !== 'string' || !args[inputs[key]]) throw new Error('Informe --' + inputs[key] + ' para ' + key);
    }
  }
  if (existsSync(join(outDir, 'wrapped.json')) || existsSync(dataDir))
    throw new Error('Já há uma coleta ou demo neste destino. Use outro --profile ou --out vazio.');
  mkdirSync(outDir, { recursive: true });
  mkdirSync(dataDir);
  for (const key of new Set(selected)) {
    try { node('collectors/' + key + '.mjs'); }
    catch { console.error('[' + key + '] falhou. Dados indisponíveis.'); }
  }
  node('core/build.mjs');
}

switch (cmd) {
  case 'doctor': doctor(); break;
  case 'demo': {
    const cfg = config();
    const file = join(cfg.outDir, 'wrapped.json');
    const demo = readFileSync(join(root, 'examples', 'demo.json'), 'utf8');
    if (cfg.profile || existsSync(cfg.dataDir) || (existsSync(file) && readFileSync(file, 'utf8') !== demo))
      throw new Error('Use --out em uma pasta separada para o demo, sem --profile.');
    mkdirSync(cfg.outDir, { recursive: true });
    writeFileSync(file, demo);
    console.log(`Dados fictícios em ${join(cfg.outDir, 'wrapped.json')}. Siga com "wrapped theme" e "wrapped review".`);
    break;
  }
  case 'collect': collect(); break;
  case 'html': {
    const { args } = config();
    if (args.frames !== undefined || args.still !== undefined || (args.preview && args.standalone))
      throw new Error('Use html com vídeos completos ou html --preview para uma prévia.');
    if (args.preview) node('video/prepare.mjs', [...rest, '--html-only']);
    else node('video/render.mjs', [...rest, '--format=both']);
    break;
  }
  case 'export': node('video/render.mjs', [...rest, '--format=both']); break;
  case 'theme':
    if (rest.includes('--list')) {
      const { PRESETS } = await import('../core/theme.mjs');
      const { soundtracks } = await import('../core/soundtracks.mjs');
      for (const [k, p] of Object.entries(PRESETS)) console.log(`${k.padEnd(10)} ${p.label}  ${p.colors.join(' ')}`);
      console.log('Trilhas (--soundtrack=auto por padrão)');
      console.log('--music-file=<arquivo> para uma música sua (requer FFmpeg)');
      for (const [k, label] of Object.entries(soundtracks)) console.log(k.padEnd(10) + ' ' + label);
    } else node('core/theme.mjs');
    break;
  case 'insights': {
    const metrics = metricsFor(config());
    console.log(JSON.stringify({ year: metrics.year, insights: metrics.insights ?? [] }, null, 2));
    break;
  }
  case 'story': await story(); break;
  case 'copy': await copy(); break;
  case 'prepare': node('video/prepare.mjs'); break;
  case 'video': node('video/render.mjs'); break;
  case 'review': node('video/review.mjs'); break;
  case 'all':
    collect();
    node('video/render.mjs', [...rest, '--format=both']);
    node('video/review.mjs', [...rest, '--format=both']);
    break;
  default: console.log(HELP);
}
