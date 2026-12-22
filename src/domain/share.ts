import { COURSES } from './curriculum';
import { info, semItems } from './rules';
import type { Campus, Slot, State, Weekday } from './types';

/**
 * Grade compartilhável: a semana vai DENTRO do link (depois do #), sem passar por servidor.
 * Leva só código, turma, horários, campus e, para disciplina fora do currículo, o nome.
 * Nada de notas, faltas, histórico ou dados pessoais.
 */
export interface SharedItem { c: string; tu: string; h: Slot[]; campus?: Campus; t?: string; ch?: number }
export interface SharedGrade { sem: string; items: SharedItem[] }

export const SHARE_PREFIX = '#ver=';
const MAX_ITEMS = 15;
const CAMPI: Campus[] = ['Pampulha', 'Centro', 'Saúde', 'Online'];
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

const b64url = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64url = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));

/** Grade do semestre (planejadas e cursando) no formato do link. */
export function shareGrade(S: State, sem: string): SharedGrade {
  const items = semItems(S, sem).slice(0, MAX_ITEMS).map((a) => {
    const it: SharedItem = { c: a.c, tu: a.tu ?? '', h: (a.h || []).map((x) => ({ d: x.d, i: x.i, f: x.f })) };
    if (a.campus && a.campus !== 'Pampulha') it.campus = a.campus;
    if (!COURSES[a.c]) { const i = info(a); it.t = i.t; it.ch = i.ch; }
    return it;
  });
  return { sem, items };
}

/** Texto compacto: [sem, [[código, turma, "d,HH:MM,HH:MM;…", campus, nome, ch], …]]. */
export function encodeShare(g: SharedGrade): string {
  const rows = g.items.map((x) => {
    const r: (string | number)[] = [x.c, x.tu, x.h.map((h) => `${h.d},${h.i},${h.f}`).join(';')];
    if (x.campus || x.t) r.push(x.campus ?? '');
    if (x.t) r.push(x.t, x.ch ?? 0);
    return r;
  });
  return b64url(JSON.stringify([g.sem, rows]));
}

/** Lê e valida um link recebido. Qualquer coisa estranha vira null ou é descartada. */
export function decodeShare(code: string): SharedGrade | null {
  try {
    const raw = JSON.parse(unb64url(code.trim()));
    if (!Array.isArray(raw) || typeof raw[0] !== 'string' || !/^\d{4}\/[12]$/.test(raw[0]) || !Array.isArray(raw[1])) return null;
    const items: SharedItem[] = [];
    for (const r of raw[1].slice(0, MAX_ITEMS)) {
      if (!Array.isArray(r) || typeof r[0] !== 'string' || !/^[A-Z]{2,4}\d{2,4}[A-Z]?$/.test(r[0])) continue;
      const h: Slot[] = String(r[2] ?? '').split(';').filter(Boolean).map((p) => p.split(','))
        .filter(([d, i, f]) => /^[0-6]$/.test(d) && TIME.test(i) && TIME.test(f) && i < f)
        .map(([d, i, f]) => ({ d: +d as Weekday, i, f })).slice(0, 8);
      const it: SharedItem = { c: r[0], tu: String(r[1] ?? '').slice(0, 8), h };
      if (CAMPI.includes(r[3])) it.campus = r[3];
      if (typeof r[4] === 'string' && r[4].trim()) { it.t = r[4].slice(0, 80); it.ch = Math.max(0, Math.min(999, +r[5] || 0)); }
      items.push(it);
    }
    return { sem: raw[0], items };
  } catch { return null; }
}

export const shareUrl = (origin: string, g: SharedGrade) => `${origin}/${SHARE_PREFIX}${encodeShare(g)}`;
export const shareFromHash = (hash: string): SharedGrade | null =>
  hash.startsWith(SHARE_PREFIX) ? decodeShare(hash.slice(SHARE_PREFIX.length)) : null;

/** Nome e carga para mostrar. */
export const sharedName = (x: SharedItem) => COURSES[x.c]?.nome ?? x.t ?? x.c;
export const sharedCh = (x: SharedItem) => COURSES[x.c]?.ch ?? x.ch ?? 0;
export const sharedGroup = (x: SharedItem) => COURSES[x.c]?.grupo ?? 16;
