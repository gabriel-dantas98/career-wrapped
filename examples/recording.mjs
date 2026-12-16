// Editorial copy and artwork for the fictional recording only.
import demo from './demo.json' with { type: 'json' };
import { makeTheme } from '../core/theme.mjs';
import { buildScript } from '../video/prepare.mjs';

export const theme = makeTheme({ preset: 'synthwave', soundtrack: 'samba-rock' });
theme.avatar = {
  kind: 'moon', badge: 'hex', color: '#8c7aff',
  emblem: ['..##...', '.##....', '###..#.', '###....', '.###..#', '.#####.', '...##..'],
};
theme.copy = {
  'intro.h1': 'Seu ano teve uma cena pós-créditos. A que horas ela começa?',
  'intro.sub': 'A pista está no horário das suas perguntas.',
  'github.h1': 'O pico de abertura dos PRs foi às ' + demo.github.prPeakHour + 'h. Guarde esse horário.',
  'contrib.h1': 'Maio ficou com o prédio mais alto da cidade.',
  'factory.h1': 'Até o código tem cenas que ficam na sala de edição.',
  'repos.sub': demo.github.reposTiny + ' ainda quase vazios. Histórias em pré-produção.',
  'band.h1': 'Nos bastidores, um trio de ferramentas.',
  'prompts.sub': 'Uma hora depois do pico dos PRs. ' + demo.ai.nightPct + '% dos prompts entre 22h e 4h.',
  'quote.sub': 'Até a continuação ganhou uma continuação.',
  'tokens.h1': 'Água sabor “só mais um prompt”.',
  'tokens.sub': 'Seu prompt mais repetido foi “' + demo.ai.topPrompt.text + '”.',
  'luma.sub': 'Dessa vez, seu nome estava nos créditos.',
  'archetype.pre': 'O pico às ' + demo.ai.peakHour + 'h entregou sua classe.',
  'summary.sub': 'A cena pós-créditos começou às ' + demo.ai.peakHour + 'h. Você ainda estava digitando.',
};
export const recording = buildScript(demo, theme);
