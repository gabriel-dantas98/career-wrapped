// What the soundtrack needs to follow the picture: a mood per scene, the silences, and a cue for each thing
// that lands on screen. Delays mirror the ones in video/src (frames at 30 fps). Pure, so the offline
// player can derive the same score from the same script.
const BEAT = 15;
export const LAND = 45; // a rolling number settles three beats in, together with the music

/** Characters of a typed quote shown per frame. */
export const typingRate = (text) => Math.max(1 / 3, text.length / 60);

export function musicScore(script) {
  const sections = [], cues = [], breaks = [];
  script.scenes.forEach((s, si) => {
    const at = (beat, frames = 0) => (s.from + beat * BEAT + frames) / script.fps;
    sections.push({ bar: s.from / script.barFrames, bars: s.bars, mood: s.mood });
    cues.push({ t: at(0), type: si ? 'cut' : 'boom' });
    if (s.break) breaks.push({ from: at(s.break[0]), to: at(s.break[1]) });
    if (s.stage?.label) cues.push({ t: at(s.stage.labelAt ?? 5), type: 'pop' });
    if (s.stage?.kind === 'podium') for (let i = 0; i < s.stage.data.count; i++) cues.push({ t: at(2 - i, 6), type: 'thump' });
    for (const b of s.blocks) {
      if (b.t === 'count') cues.push({ t: at(b.at), type: 'count' });
      if (b.t === 'year') [0, 5, 10, 15].forEach((d) => cues.push({ t: at(b.at, d + 4), type: 'thump' }));
      if (b.t === 'quote') cues.push({ t: at(b.at), type: 'typing', n: b.text.length, step: 1 / typingRate(b.text) / script.fps });
      if (b.t === 'card') cues.push({ t: at(b.at, 8), type: 'thump' });
      const step = { chips: 4, rows: 7, facts: 5, lines: 6 }[b.t];
      if (step) (b.items ?? b.rows).forEach((_, i) => cues.push({ t: at(b.at, i * step + 2), type: 'item', i }));
    }
  });
  return { sections, cues: cues.filter((c) => c.t >= 0), breaks };
}
