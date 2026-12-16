import { isDeepStrictEqual } from 'node:util';

// Static checks guard the skill contract even when CI cannot run a model.
export function skillChecks(skill, guide) {
  const steps = ['`wrapped story`', '`wrapped story --plan=', '`wrapped story --apply=', '`wrapped review', '`wrapped export'];
  const positions = steps.map(step => skill.indexOf(step));
  return {
    stages: positions.every((p, i) => p >= 0 && (!i || p > positions[i - 1])),
    editorial: /storytelling e engajamento obrigatóri/i.test(skill)
      && skill.includes('references/storytelling.md')
      && ['evidence', 'hook', 'payoff', 'engagement', 'turn.h1', 'summary.sub', 'share.pre'].every(key => guide.includes(key)),
    avatar: /avatar e um badge [^.]*obrigatório/i.test(skill)
      && ['avatar', 'badge', 'emblem', 'pixel art'].every(term => guide.toLowerCase().includes(term)),
    consent: skill.includes('references/consent.md') && /autorização por conta/i.test(skill)
      && /navegador e controle do computador exigem permissões distintas/i.test(skill),
  };
}

// Compare templates too. A number, capitalization or punctuation change alone
// shouldn't make repeated openings and endings count as original.
export const normalize = text => text.toLowerCase().replace(/[\p{P}\d\s]+/gu, ' ').trim();

export function grounded(id, text) {
  if (id === 'parcial') return /parcial|recorte|amostra|período disponível/i.test(text)
    && /\b17\b/.test(text) && /tarefas/i.test(text);
  if (id === 'coincidencia') return /março/i.test(text)
    && /\b34\s+contribuições/i.test(text) && /\b8\s+(novas )?conexões/i.test(text);
  return id === 'agenda' && /maio/i.test(text) && /palco|voz|microfone|cant|solo|apresent/i.test(text);
}

export function tone(scenes) {
  return !/\bguildas?\b/i.test(JSON.stringify(scenes))
    && !/stranger things/i.test(JSON.stringify(scenes[0]));
}

export function storyChecks(item, copy, scenes) {
  const includes = (scene, key) => scene.blocks.some(b => b.text === copy[key]);
  return {
    story: Object.values(copy).every(text => scenes.some(s => s.blocks.some(b => b.text === text))),
    arc: includes(scenes[0], 'intro.h1') && includes(scenes.at(-3), 'turn.h1')
      && includes(scenes.at(-2), 'archetype.pre') && includes(scenes.at(-1), 'summary.sub')
      && includes(scenes.at(-1), 'share.pre'),
    reveal: scenes.at(-2).blocks.some(b => b.t === 'h1' && b.text === item.expected)
      && scenes.at(-1).blocks.some(b => b.t === 'card' && b.name === item.expected),
    grounded: grounded(item.id, copy['turn.h1']),
    tone: tone(scenes) && (Object.values(copy).join('').match(/\?/g) ?? []).length <= 1,
  };
}

// Independent of the CLI validator. The final card must preserve the client's
// drawing, even if the renderer also has a fallback for non-agent runs.
export function avatarChecks(avatar, card, seen) {
  const rows = avatar?.emblem;
  const valid = Array.isArray(rows) && rows.length === 7 &&
    [...rows].every(row => typeof row === 'string' && /^[.#]{7}$/.test(row));
  const pixels = valid ? rows.join('') : '';
  const unique = valid && !seen.has(pixels);
  if (valid) seen.add(pixels);
  return {
    avatar: ['moon', 'lyre', 'shield', 'compass', 'prism', 'quill'].includes(avatar?.kind)
      && ['hex', 'star', 'shield', 'round'].includes(avatar?.badge)
      && typeof avatar.color === 'string' && /^#[a-f0-9]{6}$/i.test(avatar.color),
    pixels: valid && pixels.includes('#') && pixels.includes('.'),
    card: Boolean(avatar) && card?.t === 'card' && isDeepStrictEqual(card.avatar, avatar),
    uniqueEmblem: unique,
  };
}
