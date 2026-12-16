// Editorial copy and artwork for the fictional recording only.
import demo from './demo.json' with { type: 'json' };
import { compact, nf, REF } from '../core/analogies.mjs';
import { makeTheme } from '../core/theme.mjs';
import { loadRefs } from '../core/copy.mjs';
import { buildScript } from '../video/prepare.mjs';

export const theme = makeTheme({ preset: 'synthwave', soundtrack: 'samba-rock' });
theme.avatar = {
  kind: 'moon', badge: 'hex', color: '#8c7aff',
  emblem: ['..##...', '.##....', '###..#.', '###....', '.###..#', '.#####.', '...##..'],
};
const { github, ai, tokens, luma } = demo;
const rockets = 3 * loadRefs(demo.year).artemis2.anchors.slsHeightM;
const letters = ai.topPrompt.text.length;
const total = compact(tokens.total);
theme.copy = {
  'intro.h1': `De ${nf(ai.prompts / 1000)} mil prompts, qual você mais repetiu?`,
  'intro.sub': `A resposta tem ${letters} letras.`,
  'github.h1': `O horário mais comum pra abrir um PR foi às ${github.prPeakHour}h.`,
  'contrib.h1': `Maio teve ${nf(github.months[4])} contribuições, quase o dobro de junho.`,
  'factory.h1': `Um único PR ficou de fora. Ele adicionou ${nf(github.hugeLines)} linhas.`,
  'repos.sub': `${github.reposTiny} deles ocupam menos de 50 KB cada.`,
  'band.h1': `Você usou o Claude Code em ${ai.claudeDays} dias diferentes.`,
  'prompts.sub': 'Uma hora depois do pico de PRs.',
  'quote.sub': 'Já dá pra trocar o Caps Lock por uma tecla só pra isso.',
  'tokens.h1': `Isso dá uns ${tokens.readingText}.`,
  'tokens.sub': `A conta considera ${REF.readingWpm} palavras por minuto.`,
  'a4.h1': `A pilha teria ${tokens.stackText}. Três foguetes da Artemis II empilhados chegariam a ${rockets} m.`,
  'luma.h1': `Em ${luma.hosted} deles, você estava no palco.`,
  'archetype.pre': 'O horário dos prompts definiu sua classe.',
  'summary.sub': `Você usou ${total.v} ${total.unit} de tokens. Pra pedir mais, bastaram ${letters} letras.`,
  'share.pre': 'Compartilhe com quem revisou seus PRs.',
};
export const recording = buildScript(demo, theme);
