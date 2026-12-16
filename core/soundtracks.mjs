// Only the resolved track name leaves the CLI. Never put a profile ID or seed in the player.
import { createHash } from 'node:crypto';

export const soundtracks = {
  synthpop: 'Synth-pop · sintetizadores e arpejos',
  lofi: 'Lo-fi · piano elétrico e batida relaxada',
  bossa: 'Bossa · violão sincopado e baixo',
  arcade: 'Arcade · melodia de 8 bits e baixo de onda triangular',
};

export function checkSoundtrack(value) {
  if (typeof value === 'string' && (value === 'auto' || Object.hasOwn(soundtracks, value))) return value;
  throw new Error('Use --soundtrack=auto|' + Object.keys(soundtracks).join('|'));
}

export function selectSoundtrack(m, theme) {
  const choice = checkSoundtrack(theme.soundtrack ?? 'auto');
  if (choice !== 'auto') return choice;
  const scores = Object.keys(soundtracks);
  const seed = JSON.stringify([m.profile, m.year, theme.variant, m.github?.login, m.github?.contributions,
    m.github?.prs, m.ai?.prompts, m.ai?.peakHour, m.ai?.cursorLines, m.ai?.codexThreads, m.tokens?.total,
    m.luma?.events, m.linkedin?.newConnections, m.linkedin?.posts, m.activity?.map(item => item.count)]);
  return scores[createHash('sha256').update(seed).digest().readUInt32BE() % scores.length];
}
