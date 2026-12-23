// Plays a video script. Synth-pop is composed here from one theme (the "hook"): hinted at in the opening,
// in full with the AI scenes, quiet for the prompt and back after the reveal. The other soundtracks come
// from grooves.mjs. All of them get the same picture cues, silence before the reveal and loudness.
// Every scene names a mood and every number, card and cut leaves a cue (video/score.mjs). Pure math +
// seeded noise, no Node APIs: the video and the offline player's worker produce the same bytes.
import { arrange } from './grooves.mjs';

export const BPM = 120;
export const SR = 44100;
const BEAT = 60 / BPM, BAR = BEAT * 4, STEP = BEAT / 4;
const TAU = Math.PI * 2;
const LOUDNESS = -14; // LUFS, what Instagram, TikTok and YouTube normalize to
const CEILING = 0.84; // about -1.5 dBFS, leaves room for the AAC encoder

const hz = (n) => 440 * 2 ** ((n - 69) / 12);
const samples = (s) => Math.round(s * SR);

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
}

// ---------- score ----------

// root = bass note, notes = chord voicing.
const C = {
  Am9: { root: 33, notes: [57, 60, 64, 71] }, F: { root: 29, notes: [57, 60, 64, 65] }, CE: { root: 28, notes: [55, 60, 62, 64] },
  G: { root: 31, notes: [55, 59, 62, 69] }, Am: { root: 33, notes: [57, 60, 64, 67] }, Em: { root: 28, notes: [55, 59, 62, 64] },
  Dm: { root: 26, notes: [57, 60, 64, 65] }, Cmaj: { root: 24, notes: [55, 60, 64, 67] },
};
const VERSE = [C.Am9, C.F, C.CE, C.G];
const CHORUS = [C.F, C.G, C.Am, C.Em];
const FINALE = [C.F, C.G, C.Am, C.Cmaj];

// The hook, one bar per chord of the chorus: [16th step, note, length in steps].
const HOOK = [
  [[0, 76, 3], [3, 74, 3], [6, 72, 2], [8, 69, 3], [11, 72, 3], [14, 74, 2]],
  [[0, 74, 6], [6, 71, 2], [8, 67, 4], [12, 71, 2], [14, 72, 2]],
  [[0, 76, 3], [3, 74, 3], [6, 76, 2], [8, 79, 4], [12, 76, 4]],
  [[0, 74, 3], [3, 71, 3], [6, 67, 2], [8, 71, 6], [14, 72, 2]],
];
const HOOK_END = [[0, 76, 3], [3, 79, 3], [6, 76, 2], [8, 84, 8]];

// Pitches that ring in tune with each groove: rolling digits, and the chord a number lands on.
const TONES = {
  synthpop: { scale: [69, 72, 74, 76, 79, 81, 84, 86, 88, 91], glass: [57, 60, 64, 65] },
  lofi: { scale: [69, 72, 74, 76, 79, 81, 84, 86, 88, 91], land: [60, 64, 67], glass: [57, 60, 64, 67] },
  bossa: { scale: [69, 71, 74, 76, 78, 81, 83, 86, 88, 90], land: [62, 66, 69], glass: [57, 62, 64, 66] },
  arcade: { scale: [69, 72, 74, 77, 79, 81, 84, 86, 89, 91], land: [60, 65, 69], glass: [57, 60, 65, 69] },
};

// What plays in each mood. Numbers are gains; `cut` is the brightness of the harmony in Hz.
const MOODS = {
  open: { chords: CHORUS, pad: 0.8, bell: 1, cut: 900 },
  groove: { chords: VERSE, pad: 0.7, stab: 0.6, bass: 0.85, kick: 1, clap: 0.7, hat: 0.6, cut: 1900 },
  drive: { chords: VERSE, pad: 0.7, stab: 0.8, bass: 1, kick: 1, clap: 1, hat: 1, shaker: 0.8, arp: 0.8, cut: 3600 },
  chorus: { chords: CHORUS, pad: 0.9, saws: 1, bass: 1, kick: 1, clap: 1, hat: 1, shaker: 1, arp: 0.6, lead: 0.9, cut: 9000 },
  hush: { chords: [C.Dm, C.Am9], pad: 1, bell: 0.5, cut: 800 },
  reveal: { chords: [C.Am9, C.F, C.G, C.Am], pad: 1, cut: 700 },
  finale: { chords: FINALE, pad: 1, saws: 1, bass: 1, kick: 1, clap: 1, hat: 1, shaker: 1, arp: 0.8, lead: 1, bell: 0.6, cut: 12000 },
};

// ---------- sound design: each voice renders once and is reused ----------

/** Band-limited saw step (polyBLEP), so high notes do not alias. */
function saw(ph, dt) {
  let v = 2 * ph - 1;
  if (ph < dt) { const t = ph / dt; v -= t + t - t * t - 1; } else if (ph > 1 - dt) { const t = (ph - 1) / dt; v -= t * t + t + t + 1; }
  return v;
}

/** Runs a 2-pole filter in place. cutoff(i) in Hz is read every 32 samples. */
function filter(buf, cutoff, q = 0.7, type = 'low') {
  let lo = 0, bd = 0, g = 0, a1 = 0, a2 = 0, a3 = 0;
  const k = 1 / q;
  for (let i = 0; i < buf.length; i++) {
    if (i % 32 === 0) { g = Math.tan(Math.PI * Math.min(0.45, Math.max(20, cutoff(i)) / SR)); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; }
    const v3 = buf[i] - lo, v1 = a1 * bd + a2 * v3, v2 = lo + a2 * bd + a3 * v3;
    bd = 2 * v1 - bd; lo = 2 * v2 - lo;
    buf[i] = type === 'low' ? v2 : type === 'band' ? v1 : buf[i] - k * v1 - v2;
  }
  return buf;
}

const make = (seconds, fn) => { const b = new Float32Array(samples(seconds)); for (let i = 0; i < b.length; i++) b[i] = fn(i / SR, i); return b; };
const noiseBuf = (seconds, seed) => { const r = rng(seed); return make(seconds, () => r()); };
const shape = (buf, env) => { for (let i = 0; i < buf.length; i++) buf[i] *= env(i / SR); return buf; };

function detuned(note, seconds, voices, spread, seed) {
  const r = rng(seed + note * 131), out = new Float32Array(samples(seconds));
  for (let v = 0; v < voices; v++) {
    const det = voices > 1 ? (v / (voices - 1)) * 2 - 1 : 0;
    const dt = (hz(note) * 2 ** ((det * spread) / 1200)) / SR;
    let ph = (r() + 1) / 2;
    for (let i = 0; i < out.length; i++) { out[i] += saw(ph, dt) / Math.sqrt(voices); ph += dt; if (ph >= 1) ph -= 1; }
  }
  return out;
}

const VOICES = {
  kick: () => make(0.42, (t) => Math.tanh(1.6 * Math.sin(TAU * (47 * t + (125 / 34) * (1 - Math.exp(-t * 34))))) * Math.exp(-t * 7.5) * Math.min(1, t * 1500) + Math.sin(TAU * 1900 * t) * Math.exp(-t * 420) * 0.25),
  clap: () => shape(filter(noiseBuf(0.3, 21), () => 1700, 0.9, 'band'), (t) => 2.4 * (Math.exp(-t * 17) * 0.75 + [0, 0.011, 0.023].reduce((s, d) => s + (t >= d ? Math.exp(-(t - d) * 160) : 0), 0))),
  snare: () => { const n = filter(noiseBuf(0.18, 22), () => 1200, 0.7, 'high'); return shape(n, (t) => Math.exp(-t * 24)).map((v, i) => v * 0.6 + Math.sin(TAU * 190 * (i / SR)) * Math.exp((-i / SR) * 30) * 0.5); },
  hat: () => shape(filter(noiseBuf(0.05, 23), () => 8200, 0.8, 'high'), (t) => Math.exp(-t * 95)),
  open: () => shape(filter(noiseBuf(0.24, 24), () => 7400, 0.8, 'high'), (t) => Math.min(1, t * 400) * Math.exp(-t * 15)),
  shaker: () => shape(filter(noiseBuf(0.09, 25), () => 6000, 1.2, 'band'), (t) => Math.sin(Math.min(1, t / 0.05) * Math.PI) * 1.6),
  crash: () => shape(filter(noiseBuf(2.6, 26), () => 4200, 0.6, 'high'), (t) => Math.exp(-t * 1.9) * 0.9),
  boom: () => make(2.6, (t) => Math.tanh(1.5 * Math.sin(TAU * (32 * t + 9 * (1 - Math.exp(-t * 9))))) * Math.exp(-t * 1.9)),
  thump: () => make(0.5, (t) => Math.sin(TAU * (50 * t + 1.6 * (1 - Math.exp(-t * 22)))) * Math.exp(-t * 11)),
  // Scene cut: air that swells into the cut (0.45 s in) and falls away.
  whoosh: () => shape(filter(noiseBuf(0.95, 27), (i) => 350 + 4200 * Math.exp(-(((i / SR - 0.45) / 0.2) ** 2)), 1.4, 'band'), (t) => (t < 0.45 ? (t / 0.45) ** 2.4 : Math.exp(-(t - 0.45) * 7)) * 1.5),
  key: () => shape(filter(noiseBuf(0.03, 28), () => 3100, 1.6, 'band'), (t) => Math.exp(-t * 190) * 2.2),
  pop: () => make(0.09, (t) => Math.sin(TAU * (520 * t + 5 * (1 - Math.exp(-t * 60)))) * Math.exp(-t * 48)),
};
const fmBell = (note) => make(1.7, (t) => { const f = hz(note); return Math.sin(TAU * f * t + 1.7 * Math.exp(-t * 7) * Math.sin(TAU * f * 3.5 * t)) * Math.exp(-t * 3.4) * Math.min(1, t * 900); });
const pluck = (note) => shape(filter(detuned(note, 0.34, 2, 9, 5), (i) => 500 + 5200 * Math.exp((-i / SR) * 17), 1.1), (t) => Math.exp(-t * 9.5) * Math.min(1, t * 700));
const bassNote = (note, len) => { const s = filter(detuned(note + 12, len, 2, 7, 9), (i) => 160 + 1500 * Math.exp((-i / SR) * 13), 1.3); return shape(s.map((v, i) => Math.tanh(v * 0.8) * 0.55 + Math.sin(TAU * hz(note + 12) * (i / SR)) * 0.75), (t) => Math.min(1, t * 300) * Math.min(1, (len - t) * 60) * Math.exp(-t * 2.4)); };
const leadNote = (note, len) => {
  const total = len + 0.12, body = detuned(note, total, 5, 13, 3), sub = detuned(note - 12, total, 1, 0, 4);
  return shape(filter(body.map((v, i) => v + sub[i] * 0.35), (i) => 1500 + 3800 * Math.exp((-i / SR) * 5), 0.8), (t) => Math.min(1, t * 120) * Math.min(1, Math.max(0, total - t) * 9) * (0.72 + 0.28 * Math.exp(-t * 7)));
};

/** Stereo reverb (parallel combs into allpasses, as in Freeverb). */
function reverb(send, wet) {
  const n = send.length;
  [0, 23].forEach((spread, ch) => {
    const mix = new Float32Array(n);
    for (const d of [1116, 1188, 1277, 1356, 1422, 1491]) {
      const line = new Float32Array(Math.round(((d + spread) * SR) / 44100)); let p = 0, lp = 0;
      for (let i = 0; i < n; i++) { const y = line[p]; lp = y * 0.72 + lp * 0.28; line[p] = send[i] + lp * 0.83; mix[i] += y; if (++p === line.length) p = 0; }
    }
    for (const d of [556, 441, 341]) {
      const line = new Float32Array(Math.round(((d + spread) * SR) / 44100)); let p = 0;
      for (let i = 0; i < n; i++) { const y = line[p], x = mix[i]; line[p] = x + y * 0.5; mix[i] = y - x * 0.5; if (++p === line.length) p = 0; }
    }
    filter(mix, () => 260, 0.7, 'high');
    for (let i = 0; i < n; i++) wet[ch][i] += mix[i] * 0.16;
  });
}

// ---------- arrangement ----------

/**
 * @param {number} seconds total length
 * @param {object} [score] see video/score.mjs
 * @param {{bar: number, bars: number, mood: string}[]} [score.sections] one per scene
 * @param {{t: number, type: string, i?: number, n?: number, step?: number}[]} [score.cues] sounds tied to the picture
 * @param {{from: number, to: number}[]} [score.breaks] silences in seconds; each ends with an impact
 * @param {string} [soundtrack] a name from core/soundtracks.mjs
 * @returns {{L: Float32Array, R: Float32Array}}
 */
export function compose(seconds, { sections = [{ bar: 0, bars: Math.ceil(seconds / BAR), mood: 'drive' }], cues = [], breaks = [] } = {}, soundtrack = 'synthpop') {
  const n = samples(seconds);
  const bus = () => [new Float32Array(n), new Float32Array(n)];
  const drums = bus(), bass = bus(), harmony = bus(), melody = bus(), fx = bus();
  const send = new Float32Array(n), duck = new Float32Array(n).fill(1);
  const cache = new Map();
  const voice = (key, build) => { let v = cache.get(key); if (!v) cache.set(key, (v = build())); return v; };
  const put = (to, buf, at, gain, pan = 0, wet = 0) => {
    const i0 = samples(at), l = gain * Math.cos((pan + 1) * Math.PI / 4) * 1.414, r = gain * Math.sin((pan + 1) * Math.PI / 4) * 1.414;
    for (let k = Math.max(0, -i0), end = Math.min(buf.length, n - i0); k < end; k++) { const v = buf[k], i = i0 + k; to[0][i] += v * l; to[1][i] += v * r; if (wet) send[i] += v * gain * wet; }
  };
  const hit = (to, name, at, gain, pan, wet) => put(to, voice(name, VOICES[name]), at, gain, pan, wet);
  const kick = (at, gain = 1) => {
    hit(drums, 'kick', at, 0.62 * gain);
    const i0 = samples(at), len = samples(0.3);
    for (let k = 0; k < len && i0 + k < n; k++) { const x = k / len; duck[i0 + k] = Math.min(duck[i0 + k], 1 - 0.72 * gain * (1 - x) ** 2 * Math.min(1, k / 90)); }
  };
  const silent = (t) => breaks.some((b) => t >= b.from - 0.01 && t < b.to - 0.01);
  const chordAt = [];
  const own = soundtrack === 'synthpop', tones = TONES[soundtrack];
  if (!own) {
    const noise = rng(2026);
    const add = (buf, i, v) => { if (i >= 0 && i < n) buf[i] += v; };
    arrange(soundtrack, {
      sr: SR, bar: BAR, totalBars: Math.ceil(seconds / BAR), drops: new Set(sections.map((s) => s.bar)), noise, midi: hz,
      both: (i, v, pan = 0) => { add(melody[0], i, v * (1 - pan)); add(melody[1], i, v * (1 + pan)); },
    });
    // The groove breathes with the beat.
    for (const ch of melody) for (let i = 0; i < n; i++) ch[i] *= 0.78 + 0.22 * Math.min(1, ((i / SR) % BEAT) / 0.18);
  }

  if (own) sections.forEach((sec, si) => {
    const mood = MOODS[sec.mood] ?? MOODS.drive;
    const next = sections[si + 1], last = si === sections.length - 1;
    // Keep counting through neighbours that share a progression, so the harmony never restarts mid-phrase.
    let phase = 0;
    for (let k = si - 1; k >= 0 && (MOODS[sections[k].mood] ?? MOODS.drive).chords === mood.chords; k--) phase += sections[k].bars;
    const brk = breaks.find((b) => b.from >= sec.bar * BAR && b.from < (sec.bar + sec.bars) * BAR);

    for (let b = 0; b < sec.bars; b++) {
      const bar = sec.bar + b, t0 = bar * BAR;
      if (t0 >= seconds) return;
      const ending = last && b === sec.bars - 1;
      const c = (phase + b) % mood.chords.length;
      const chord = ending ? C.Cmaj : mood.chords[c];
      chordAt[bar] = chord;
      // After a break the scene plays with the finale's band.
      const m = brk && t0 >= brk.to ? { ...MOODS.finale, bell: 0 } : mood;
      const turn = b === sec.bars - 1 && next; // last bar before a cut: fill
      const calm = !m.kick;

      // Harmony
      chord.notes.forEach((note, k) => {
        const pan = (k / (chord.notes.length - 1)) * 1.2 - 0.6;
        const pad = voice(`pad${note}`, () => shape(detuned(note, BAR + 0.5, 4, 11, 1), (t) => Math.min(1, t / 0.18) * Math.min(1, (BAR + 0.5 - t) / 0.5)));
        put(harmony, pad, t0, 0.05 * m.pad, pan, 0.5);
        if (m.saws) put(harmony, voice(`saw${note}`, () => shape(detuned(note + 12, BAR + 0.1, 7, 19, 2), (t) => Math.min(1, t * 90) * Math.min(1, (BAR + 0.1 - t) * 12))), t0, 0.05 * m.saws, -pan, 0.35);
        if (m.stab && !ending) for (const s of [3, 6, 11, 14]) put(harmony, voice(`stab${note}`, () => shape(detuned(note + 12, 0.22, 3, 14, 6), (t) => Math.exp(-t * 16) * Math.min(1, t * 500))), t0 + s * STEP, 0.085 * m.stab, pan, 0.5);
      });

      if (ending) { // Final chord: one hit and let it ring.
        kick(t0); hit(drums, 'boom', t0, 0.5); hit(drums, 'crash', t0, 0.13, 0, 0.3);
        put(bass, voice('bassEnd', () => bassNote(24, 1.8)), t0, 0.4);
        [72, 76, 79, 84].forEach((note, k) => put(melody, voice(`bell${note}`, () => fmBell(note)), t0 + k * STEP, 0.17, k * 0.4 - 0.6, 0.7));
        continue;
      }

      for (let s = 0; s < 16; s++) {
        const t = t0 + s * STEP;
        if (silent(t)) continue;
        const fill = turn && s >= 12;
        if (m.kick && s % 4 === 0 && !(turn && s === 12)) kick(t, m.kick);
        if (m.clap && (s === 4 || s === 12)) hit(drums, 'clap', t, 0.2 * m.clap, 0, 0.3);
        if (m.hat && s % 4 === 2) hit(drums, 'open', t, 0.17 * m.hat, 0.2, 0.05);
        if (m.hat && s % 4 !== 2) hit(drums, 'hat', t, (s % 2 ? 0.075 : 0.12) * m.hat, -0.25);
        if (m.shaker) hit(drums, 'shaker', t - 0.02, (s % 4 === 2 ? 0.11 : 0.06) * m.shaker, 0.5);
        if (fill && m.kick) hit(drums, 'snare', t, 0.12 + 0.05 * (s - 12), (s - 13.5) * 0.2, 0.25);

        if (m.bass && !(turn && s >= 14)) {
          const note = { 0: 0, 3: 0, 6: 0, 8: 12, 10: 0, 12: 0, 14: 12 }[s];
          if (note !== undefined) put(bass, voice(`bass${chord.root + note}`, () => bassNote(chord.root + note, STEP * 1.9)), t, 0.4 * m.bass);
        }
        if (m.arp) {
          const note = chord.notes[[0, 2, 1, 3, 2, 1, 3, 2][s % 8]] + (s % 8 > 4 ? 24 : 12);
          put(melody, voice(`pluck${note}`, () => pluck(note)), t, (s % 4 === 0 ? 0.11 : 0.075) * m.arp, s % 2 ? 0.5 : -0.5, 0.45);
        }
      }

      // The hook: bells when the mood is calm, synth lead when the band is in.
      if (m.lead || m.bell) {
        const bars = m.chords === FINALE && c === 3 ? HOOK_END : HOOK[c % 4];
        for (const [s, note, len] of bars) {
          const t = t0 + s * STEP;
          if (silent(t) || (mood.chords.length === 2 && s % 8 !== 0)) continue;
          const own = mood.chords.length === 2 ? chord.notes[s ? 2 : 3] + 12 : note;
          if (m.lead) {
            const buf = voice(`lead${own}-${len}`, () => leadNote(own, len * STEP * 0.92));
            put(melody, buf, t, 0.115 * m.lead, 0, 0.4);
            [[3, 0.3, -0.7], [6, 0.17, 0.7], [9, 0.09, -0.7]].forEach(([d, g, pan]) => { if (!silent(t + d * STEP)) put(melody, buf, t + d * STEP, 0.115 * m.lead * g, pan, 0.3); });
          }
          if (m.bell) put(melody, voice(`bell${own}`, () => fmBell(own)), t, 0.12 * m.bell, s % 4 ? 0.3 : -0.3, 0.9);
        }
      }

      // Tension into a louder scene.
      if (turn && calm && !brk) {
        const len = BAR / 2;
        put(fx, voice('riser', () => shape(filter(noiseBuf(len, 40), (i) => 500 * 14 ** (i / SR / len), 1.6, 'band'), (t) => (t / len) ** 2.2 * 1.3)), t0 + BAR - len, 0.16, 0, 0.3);
        for (let s = 8; s < 16; s++) hit(drums, 'snare', t0 + s * STEP, 0.025 + 0.018 * (s - 8), 0, 0.3);
      }
    }
    // Louder than what came before: open with a crash.
    if (si && (mood.cut > (MOODS[sections[si - 1].mood] ?? MOODS.drive).cut) && mood.kick) { hit(drums, 'crash', sec.bar * BAR, 0.13, 0.2, 0.25); hit(drums, 'boom', sec.bar * BAR, 0.3); }
  });

  // Brightness of the harmony glides between scenes instead of jumping; the reveal opens it up as it gathers.
  const cutoffAt = (t) => {
    const bar = t / BAR, si = Math.max(0, sections.findLastIndex((s) => bar >= s.bar));
    const own = (k) => (MOODS[sections[k]?.mood] ?? MOODS.drive).cut;
    const brk = breaks.find((b) => t < b.to && t >= b.from - BAR);
    if (brk) return 700 * 9 ** Math.max(0, Math.min(1, (t - brk.from + BAR) / BAR));
    if (breaks.some((b) => t >= b.to && bar < sections[si].bar + sections[si].bars)) return MOODS.finale.cut;
    const x = (bar - sections[si].bar) / sections[si].bars, a = own(si), z = sections[si + 1] ? own(si + 1) : a;
    return z > a ? a * (z / a) ** (Math.max(0, x - 0.4) * 0.9) : a;
  };
  if (own) for (const ch of harmony) filter(ch, (i) => cutoffAt(i / SR), 0.75);

  // ---------- picture cues ----------
  for (const { t, type, i = 0, n: count = 1, step = 0.1 } of cues) {
    const fit = tones.land ?? (chordAt[Math.max(0, Math.floor(t / BAR))] ?? C.Am).notes.slice(1);
    if (type === 'cut') hit(fx, 'whoosh', t - 0.45, 0.2, 0, 0.25);
    if (type === 'count') { // rolling digits, then the number lands on a chord tone
      for (let k = 0; k < 10; k++) if (t + k * STEP >= 0) put(fx, voice(`tick${tones.scale[k]}`, () => shape(fmBell(tones.scale[k]), (x) => Math.exp(-x * 22))), t + k * STEP, 0.055 + k * 0.004, k % 2 ? 0.4 : -0.4, 0.3);
      const land = t + 1.5;
      fit.forEach((note, k) => put(fx, voice(`bell${note + 24}`, () => fmBell(note + 24)), land, 0.075, k * 0.5 - 0.5, 0.8));
      hit(fx, 'thump', land, 0.32);
    }
    if (type === 'item') put(fx, voice(`tick${tones.scale[(i * 2) % 10]}`, () => shape(fmBell(tones.scale[(i * 2) % 10]), (x) => Math.exp(-x * 22))), t, 0.11, i % 2 ? 0.3 : -0.3, 0.5);
    if (type === 'pop') hit(fx, 'pop', t, 0.2, 0, 0.3);
    if (type === 'thump') hit(fx, 'thump', t, 0.3, 0, 0.1);
    if (type === 'boom') { hit(fx, 'boom', t, 0.5); hit(fx, 'crash', t, 0.1, 0, 0.5); }
    if (type === 'typing') { const r = rng(500 + count), gap = Math.max(step, 0.06); for (let k = 0; k * gap < count * step; k++) hit(fx, 'key', t + k * gap, 0.22 + r() * 0.05, r() * 0.3, 0.15); }
  }

  reverb(send, harmony);

  for (const { from, to } of breaks) {
    const a = samples(from), z = Math.min(n, samples(to));
    for (const pair of [drums, bass, harmony, melody, fx]) for (const ch of pair) for (let i = a; i < z; i++) ch[i] *= Math.exp(-(i - a) / (0.07 * SR));
    for (let s = 0; s < 8; s++) hit(drums, 'snare', from - BEAT * 2 + s * STEP, 0.04 + s * 0.017, 0, 0); // roll into the silence
    hit(fx, 'thump', from + 0.05, 0.75); hit(fx, 'thump', from + 0.05 + (to - from) / 2, 0.85); // two heartbeats
    const len = to - from;
    put(fx, shape(filter(noiseBuf(len, 41), (i) => 400 * 16 ** (i / SR / len), 2, 'band'), (t) => (t / len) ** 4), from, 0.32);
    hit(fx, 'boom', to, 1); hit(fx, 'crash', to, 0.26, -0.3); hit(fx, 'crash', to + 0.013, 0.26, 0.3);
    tones.glass.forEach((note, k) => put(fx, voice(`glass${note}`, () => fmBell(note + 24)), to + k * 0.045, 0.12, k * 0.5 - 0.75));
    kick(to);
  }

  // ---------- mix ----------
  const L = new Float32Array(n), R = new Float32Array(n);
  // Synthetic impacts sit further back in the acoustic grooves.
  const level = own ? 1 : 0.6;
  [L, R].forEach((out, ch) => { for (let i = 0; i < n; i++) { const d = duck[i]; out[i] = drums[ch][i] + bass[ch][i] * d + harmony[ch][i] * d + melody[ch][i] * (own ? 0.45 + 0.55 * d : 1) + fx[ch][i] * level; } });
  for (const ch of [L, R]) filter(ch, () => 28, 0.7, 'high');
  master(L, R);
  return { L, R };
}

/** Integrated loudness in LUFS (ITU-R BS.1770: K-weighting and both gates). */
export function loudness(L, R) {
  const biquad = (x, [b0, b1, b2, a1, a2]) => { const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; };
  const bilinear = (f0, Q) => { const k = Math.tan((Math.PI * f0) / SR), a0 = 1 + k / Q + k * k; return { k, a0, a: [(2 * (k * k - 1)) / a0, (1 - k / Q + k * k) / a0] }; };
  const Q = 0.7071752369554196, vh = 10 ** (3.999843853973347 / 20), vb = vh ** 0.4996667741545416;
  const s1 = bilinear(1681.974450955533, Q), s2 = bilinear(38.13547087602444, 0.5003270373238773), { k: k1 } = s1;
  const shelf = [(vh + (vb * k1) / Q + k1 * k1) / s1.a0, (2 * (k1 * k1 - vh)) / s1.a0, (vh - (vb * k1) / Q + k1 * k1) / s1.a0, ...s1.a];
  const K = (x) => biquad(biquad(x, shelf), [1, -2, 1, ...s2.a]);
  const l = K(L), r = K(R), size = samples(0.4), hop = samples(0.1), blocks = [];
  for (let i = 0; i + size <= l.length; i += hop) { let e = 0; for (let k = i; k < i + size; k++) e += l[k] * l[k] + r[k] * r[k]; blocks.push(e / size); }
  const lufs = (e) => -0.691 + 10 * Math.log10(e || 1e-12), mean = (a) => a.reduce((s, v) => s + v, 0) / (a.length || 1);
  const heard = blocks.filter((e) => lufs(e) > -70), gate = lufs(mean(heard)) - 10;
  return lufs(mean(heard.filter((e) => lufs(e) > gate)));
}

/** Loudness target, 5 ms look-ahead limiter, fades. */
function master(L, R) {
  const n = L.length, look = samples(0.005), release = Math.exp(-1 / (0.09 * SR));
  const fadeOut = Math.min(samples(1.2), n);
  for (let pass = 0; pass < 2; pass++) {
    const g = 10 ** ((LOUDNESS - loudness(L, R)) / 20);
    if (!Number.isFinite(g)) return;
    const need = new Float32Array(n + look);
    for (let i = 0; i < n; i++) { const p = Math.max(Math.abs(L[i]), Math.abs(R[i])) * g; need[i] = p > CEILING ? CEILING / p : 1; }
    // Attack: spread each reduction backwards over the look-ahead window, then release slowly.
    let env = 1;
    const gain = new Float32Array(n);
    for (let i = n - 1, hold = 1; i >= 0; i--) { hold = Math.min(need[i], hold + 1 / look); gain[i] = hold; }
    for (let i = 0; i < n; i++) { env = gain[i] < env ? gain[i] : 1 - (1 - env) * release; env = Math.min(env, gain[i]); L[i] *= g * env; R[i] *= g * env; }
  }
  for (let i = 0; i < n; i++) { const f = Math.min(1, i / 200) * Math.min(1, (n - 1 - i) / fadeOut); L[i] *= f; R[i] *= f; }
}
