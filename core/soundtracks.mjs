// Only the resolved track name leaves the CLI. Never put a profile ID or seed in the player.
import { createHash } from 'node:crypto';

export const soundtracks = {
  synthpop: 'Synth-pop · sintetizadores e arpejos',
  disco: 'Disco · baixo em oitavas e piano no contratempo',
  'samba-rock': 'Samba-rock · guitarra sincopada, metais e percussão',
  arcade: 'Arcade · melodia de 8 bits e baixo de onda triangular',
};

export function checkSoundtrack(value) {
  if (typeof value === 'string' && (value === 'auto' || Object.hasOwn(soundtracks, value))) return value;
  throw new Error('Use --soundtrack=auto|' + Object.keys(soundtracks).join('|'));
}

// Only saved themes may refer to retired tracks or a previously imported file.
export function savedSoundtrack(value) {
  if (value === 'lofi') return 'disco';
  if (value === 'bossa') return 'samba-rock';
  if (value === 'custom') return value;
  return checkSoundtrack(value ?? 'auto');
}

export function selectSoundtrack(m, theme) {
  const choice = savedSoundtrack(theme.soundtrack);
  if (choice !== 'auto') return choice;
  const scores = Object.keys(soundtracks);
  const seed = JSON.stringify([m.profile, m.year, theme.variant, m.github?.login, m.github?.contributions,
    m.github?.prs, m.ai?.prompts, m.ai?.peakHour, m.ai?.cursorLines, m.ai?.codexThreads, m.tokens?.total,
    m.luma?.events, m.linkedin?.newConnections, m.linkedin?.posts, m.activity?.map(item => item.count)]);
  return scores[createHash('sha256').update(seed).digest().readUInt32BE() % scores.length];
}
