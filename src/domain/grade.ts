import { COURSES, PERICIA, isMandatory } from './curriculum';
import type { Offer } from './parsers/oferta';
import { guessCampus, isApproved, nextSem, prereqStatus, semKey, toMin } from './rules';
import { newAttempt } from './state';
import type { Attempt, State } from './types';

/** Minúsculas e sem acento, para busca. */
export const norm = (s: string) => (s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** Identificador estável de uma turma ofertada. */
export const offerRef = (o: Pick<Offer, 'c' | 'tu' | 'sem'>, sem = o.sem) => `${sem}|${o.c}|${o.tu}`;

/** Junta ofertas de vários PDFs: a mesma turma (código + turma) lida de novo substitui a antiga. */
export function mergeOffers(old: Offer[], add: Offer[]): Offer[] {
  const m = new Map<string, Offer>();
  for (const o of [...old, ...add]) m.set(`${o.c}|${o.tu}`, o);
  return [...m.values()].sort((a, b) => a.c.localeCompare(b.c) || a.tu.localeCompare(b.tu));
}

/** Todas as aulas começam às 17h ou depois (turma sem horário no mapa também passa). */
export const fromEvening = (o: Pick<Offer, 'h'>) => o.h.every((x) => toMin(x.i) >= 17 * 60);

/** Obrigatória (ou estágio) ainda não aprovada com todos os pré-requisitos cumpridos até o semestre. */
export function isReleased(S: State, code: string, sem: string): boolean {
  const c = COURSES[code];
  return !!c && isMandatory(c.grupo) && !isApproved(S, code) && prereqStatus(S, code, sem).every((p) => p.ok);
}

export interface OfferFilter { q: string; curriculo: boolean; pendentes: boolean; noite: boolean }

/**
 * Busca no mapa de ofertas por código ou nome (sem acento).
 * Sem texto de busca, sugere obrigatórias liberadas e optativas ★ perícia ainda não aprovadas.
 */
export function searchOffers(S: State, offers: Offer[], sem: string, f: OfferFilter): Offer[] {
  const q = norm(f.q);
  let r = offers.filter((o) =>
    (!f.curriculo || !!COURSES[o.c]) &&
    (!f.pendentes || !isApproved(S, o.c)) &&
    (!f.noite || fromEvening(o)));
  if (q) return r.filter((o) => norm(o.c).includes(q) || norm(o.t).includes(q) || norm(COURSES[o.c]?.nome ?? '').includes(q));
  r = r.filter((o) => !isApproved(S, o.c) && (isReleased(S, o.c, sem) || (PERICIA.has(o.c) && !isMandatory(COURSES[o.c]?.grupo ?? 0))));
  const rank = (o: Offer) => (isMandatory(COURSES[o.c]?.grupo ?? 0) ? COURSES[o.c].periodo ?? 0 : 100);
  return r.sort((a, b) => rank(a) - rank(b) || a.c.localeCompare(b.c) || a.tu.localeCompare(b.tu));
}

/** Tentativa planejada/cursando desta disciplina no semestre, se houver. */
export const attemptFor = (S: State, code: string, sem: string): Attempt | undefined =>
  S.at.find((a) => a.c === code && a.sem === sem && (a.st === 'pl' || a.st === 'cur'));

/**
 * Coloca a turma na grade do semestre. Se a disciplina já está lá, troca a turma
 * mantendo a mesma tentativa (parciais, faltas e checklist ficam).
 */
export function applyOffer(S: State, sem: string, o: Offer): Attempt {
  const fields: Partial<Attempt> = {
    tu: o.tu, h: o.h.map((x) => ({ ...x })), pr: o.pr, campus: guessCampus(o.c, o.cur), ref: offerRef(o, sem),
  };
  const a = attemptFor(S, o.c, sem);
  if (a) { Object.assign(a, fields); return a; }
  const fora: Partial<Attempt> = COURSES[o.c] ? {} : { t: o.t, ch: o.ch, g: 16 };
  return newAttempt(S, o.c, sem, 'pl', { ...fora, ...fields });
}

/** Semestre sugerido para montar a grade: o primeiro com planejadas, senão o seguinte ao último cursado. */
export function defaultPlanSem(S: State): string {
  const pl = S.at.filter((a) => a.st === 'pl' && semKey(a.sem) >= 10).map((a) => a.sem).sort((a, b) => semKey(a) - semKey(b));
  if (pl.length) return pl[0];
  const real = S.at.filter((a) => semKey(a.sem) >= 10).map((a) => a.sem).sort((a, b) => semKey(a) - semKey(b));
  return real.length ? nextSem(real[real.length - 1]) : '2027/1';
}

/** Semestres para escolher: os que já têm matérias, mais os próximos três a partir do sugerido. */
export function planSemesters(S: State, extra: string[] = []): string[] {
  const d = defaultPlanSem(S);
  const base = S.at.map((a) => a.sem).filter((s) => semKey(s) >= 10).concat(extra, d, nextSem(d), nextSem(nextSem(d)));
  return [...new Set(base.filter((s) => semKey(s) >= 10))].sort((a, b) => semKey(a) - semKey(b));
}
