import { createHash } from 'node:crypto';
import { classify } from './classes.mjs';

const objects = ['moon', 'lyre', 'shield', 'compass', 'prism', 'quill'];
const badges = ['hex', 'star', 'shield', 'round'];

export function profileArt(metrics, theme) {
  const { persona, kind } = classify(metrics);
  const snapshot = createHash('sha256').update(JSON.stringify([metrics, theme.refs, theme.variant])).digest('hex');
  const badge = badges[parseInt(snapshot[1], 16) % badges.length];
  return { persona, snapshot, avatarSuggestion: { kind, badge } };
}

// The agent supplies data only. Markup and rendering stay in the application.
export function validateAvatar(avatar, expectedKind) {
  const fields = ['kind', 'badge', 'color', 'emblem'];
  if (!avatar || typeof avatar !== 'object' || Array.isArray(avatar) ||
      Object.keys(avatar).length !== fields.length || !fields.every(k => Object.hasOwn(avatar, k)))
    throw new Error('Informe avatar com apenas kind, badge, color e emblem.');
  const { kind, badge, color, emblem } = avatar;
  if (!objects.includes(kind))
    throw new Error('Use moon, lyre, shield, compass, prism ou quill em avatar.kind.');
  if (expectedKind && kind !== expectedKind)
    throw new Error('O objeto da classe exige ' + expectedKind + ' em avatar.kind.');
  if (!badges.includes(badge))
    throw new Error('Use hex, star, shield ou round em avatar.badge.');
  if (typeof color !== 'string' || !/^#[a-fA-F0-9]{6}$/.test(color))
    throw new Error('Use #RRGGBB em avatar.color.');
  if (!Array.isArray(emblem) || emblem.length !== 7 ||
      [...emblem].some(row => typeof row !== 'string' || !/^[.#]{7}$/.test(row)))
    throw new Error('Desenhe avatar.emblem em sete linhas de sete pixels usando apenas . e #.');
  const pixels = emblem.join('');
  if (!pixels.includes('#') || !pixels.includes('.'))
    throw new Error('Combine pixels acesos e vazios em avatar.emblem.');
  return avatar;
}

// Direct CLI use has no agent to draw the emblem. Keep the class object and
// suggested frame, and derive a local symmetric pixel pattern from the snapshot.
export function avatarFor(metrics, theme) {
  const { snapshot, avatarSuggestion } = profileArt(metrics, theme);
  const custom = theme.story?.avatar ?? theme.avatar;
  if (custom !== undefined) return validateAvatar(custom, avatarSuggestion.kind);
  const bytes = Buffer.from(snapshot, 'hex');
  const emblem = Array.from({ length: 7 }, (_, i) => {
    const half = Array.from({ length: 4 }, (_, j) => (bytes[i] >> j) & 1 ? '#' : '.');
    if (i === 3) half[3] = '#';
    if (i === 0) half[0] = '.';
    return [...half, ...half.slice(0, 3).reverse()].join('');
  });
  return { ...avatarSuggestion, color: theme.colors[0], emblem };
}
