#!/usr/bin/env node
// Luma: reads an .ics calendar file (Luma lets you subscribe/export your events calendar).
// Usage: --luma-ics=~/Downloads/luma.ics   (optional: --luma-hosted="Evento A|Evento B" to mark talks/hosting)
// Talks: --talks=<URL ou .json> (ou TALKS_URL) lê uma página pública de palestras e soma aos eventos.
import { existsSync, readFileSync } from 'node:fs';
import { config, writeSource, missing, monthHistogram, HOME } from '../core/lib.mjs';

const cfg = config();
const how = 'No Luma, copie o link de assinatura do calendário (iCal) dos seus eventos e salve em LUMA_ICS_URL, ou rode com --luma-ics=<arquivo ou URL>.';
const file = (cfg.args['luma-ics'] ?? (cfg.profile ? undefined : process.env.LUMA_ICS_URL))?.replace(/^~/, HOME);
const talksSrc = cfg.args.talks ?? (cfg.profile ? undefined : process.env.TALKS_URL);
if (!file && !talksSrc) { missing(cfg, 'luma', 'Luma não conectado', how); process.exit(0); }
let raw = '';
if (!file) {
  // só talks
} else if (/^(https?|webcal):\/\//.test(file)) {
  // The feed URL works like a password: never print it.
  const res = await fetch(file.replace(/^webcal:/, 'https:')).catch((e) => ({ ok: false, status: e.message }));
  if (!res.ok) { missing(cfg, 'luma', `não consegui baixar o calendário do Luma (${res.status})`, how); process.exit(0); }
  raw = await res.text();
} else {
  if (!existsSync(file)) { missing(cfg, 'luma', `${file} não existe`, how); process.exit(0); }
  raw = readFileSync(file, 'utf8');
}
const text = raw.replace(/\r?\n[ \t]/g, '');
const hosted = new Set(String(cfg.args['luma-hosted'] ?? '').split('|').map((s) => s.trim().toLowerCase()).filter(Boolean));
const events = [];
for (const block of text.split('BEGIN:VEVENT').slice(1)) {
  const get = (k) => block.match(new RegExp(`^${k}[^:]*:(.*)$`, 'm'))?.[1]?.trim();
  const raw = get('DTSTART');
  if (!raw) continue;
  const m = raw.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/);
  if (!m) continue;
  const parts = [Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] ?? 0), Number(m[5] ?? 0)];
  const d = raw.endsWith('Z') ? new Date(Date.UTC(...parts)) : new Date(...parts); // UTC stamps shown in local time
  if (d.getFullYear() !== cfg.year) continue;
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const name = (get('SUMMARY') ?? 'Evento').replace(/\\,/g, ',');
  events.push({ date, name, hosted: hosted.has(name.toLowerCase()) });
}

// Talks page: a JSON list, or an HTML page whose embedded data (Next.js __NEXT_DATA__ or JSON-LD) has items with date + title.
async function readTalks(src) {
  const body = /^https?:\/\//.test(src)
    ? await fetch(src).then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
    : readFileSync(src.replace(/^~/, HOME), 'utf8');
  const blobs = [];
  if (/^\s*[[{]/.test(body)) blobs.push(body);
  for (const m of body.matchAll(/<script[^>]*(?:id="__NEXT_DATA__"|type="application\/(?:ld\+)?json")[^>]*>([\s\S]*?)<\/script>/g)) blobs.push(m[1]);
  const found = [];
  const walk = (v) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') {
      const date = v.date ?? v.startDate;
      const title = v.title ?? v.name;
      if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(date) && typeof title === 'string') found.push({ date: date.slice(0, 10), title, event: v.event ?? v.location?.name ?? null });
      else Object.values(v).forEach(walk);
    }
  };
  for (const b of blobs) { try { walk(JSON.parse(b)); } catch {} }
  return found;
}
let talksNote;
if (talksSrc) {
  try {
    const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9 ]/g, ' ');
    for (const t of await readTalks(talksSrc)) {
      if (Number(t.date.slice(0, 4)) !== cfg.year) continue;
      const key = norm(t.event ?? t.title).split(/\s+/).filter((w) => w.length > 3);
      const same = events.find((e) => e.date === t.date || (key.length && key.every((w) => norm(e.name).includes(w))));
      if (same) Object.assign(same, { hosted: true, talk: t.title });
      else events.push({ date: t.date, name: t.event ?? t.title, hosted: true, talk: t.title });
    }
  } catch (e) { talksNote = `não consegui ler as talks (${e.message})`; }
}
events.sort((a, b) => a.date.localeCompare(b.date));
const months = monthHistogram();
for (const e of events) months[Number(e.date.slice(5, 7)) - 1]++;

writeSource(cfg, 'luma', { status: events.length ? 'ok' : 'empty', reason: events.length ? undefined : 'nenhum evento no ano', events, months, hostedCount: events.filter((e) => e.hosted).length, note: talksNote });
