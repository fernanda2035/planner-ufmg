import { COURSES } from './curriculum';
import edital from '../data/edital-pcmg-perito-2024.json';
import { addDays, weekStart, ymd } from './agenda';
import { currentSem } from './routine';
import { info, semItems } from './rules';
import type { State, StudyCat, StudySession, StudyTopic } from './types';

/**
 * Cronômetro de estudos: matérias da UFMG do semestre (entram sozinhas) e assuntos
 * que você cadastra (concurso, idioma, por fora). Sessões guardam só assunto, dia e minutos.
 */
export const ufmgId = (code: string) => 'ufmg:' + code;
export const MAX_SESSION_MIN = 12 * 60;

export interface TopicView { id: string; n: string; cat: StudyCat; code?: string }

/** Assuntos para escolher: matérias do semestre atual + os seus (não arquivados). */
export function studyTopics(S: State): TopicView[] {
  const ufmg = semItems(S, currentSem(S)).map((a) => ({ id: ufmgId(a.c), n: info(a).t, cat: 'ufmg' as const, code: a.c }));
  const mine = S.est.temas.filter((t) => !t.arq).map((t) => ({ id: t.id, n: t.n, cat: t.cat }));
  return [...ufmg, ...mine];
}

export function topicName(S: State, id: string): string {
  if (id.startsWith('ufmg:')) {
    const c = id.slice(5);
    return COURSES[c]?.nome ?? S.at.find((a) => a.c === c)?.t ?? c;
  }
  if (id.startsWith('ed:')) return edital.disc.find((d) => 'ed:' + d.id === id)?.n ?? 'Edital';
  return S.est.temas.find((t) => t.id === id)?.n ?? 'Assunto apagado';
}
export const topicCat = (S: State, id: string): StudyCat =>
  id.startsWith('ufmg:') ? 'ufmg' : id.startsWith('ed:') ? 'conc' : S.est.temas.find((t) => t.id === id)?.cat ?? 'fora';

/** Cadastra um assunto. Nome repetido (sem diferença de maiúsculas) reaproveita o existente. */
export function addTopic(S: State, n: string, cat: StudyCat): StudyTopic | null {
  const name = n.trim().slice(0, 60);
  if (!name) return null;
  const same = S.est.temas.find((t) => t.n.toLowerCase() === name.toLowerCase() && t.cat === cat);
  if (same) { delete same.arq; return same; }
  const t: StudyTopic = { id: 'e' + ++S.seq, n: name, cat };
  S.est.temas.push(t);
  return t;
}

export const elapsedMin = (run: State['est']['run'], now: number) => (run ? Math.max(0, Math.round((now - run.ini) / 60000)) : 0);

/** Liga o cronômetro. Se outro estava ligado, salva o anterior antes. */
export function startTimer(S: State, t: string, now: number): StudySession | null {
  const prev = S.est.run && S.est.run.t !== t ? stopTimer(S, now) : null;
  if (!S.est.run) S.est.run = { t, ini: now };
  return prev;
}

/** Desliga e salva a sessão no dia em que começou. `min` corrige a duração (esqueceu ligado). */
export function stopTimer(S: State, now: number, min?: number): StudySession | null {
  const run = S.est.run;
  if (!run) return null;
  delete S.est.run;
  return addSession(S, run.t, ymd(new Date(run.ini)), min ?? elapsedMin(run, now));
}

/** Sessão digitada à mão (ou salva pelo cronômetro). Menos de 1 minuto não conta. */
export function addSession(S: State, t: string, dia: string, min: number): StudySession | null {
  const m = Math.min(MAX_SESSION_MIN, Math.round(min));
  if (!(m >= 1) || !/^\d{4}-\d{2}-\d{2}$/.test(dia)) return null;
  const s: StudySession = { id: 'e' + ++S.seq, t, dia, min: m };
  S.est.ses.push(s);
  return s;
}

export interface WeekStudy {
  monday: string; dates: string[]; perDay: number[]; total: number; meta: number;
  byTopic: { t: string; n: string; cat: StudyCat; min: number }[];
}

/** Estudo da semana (segunda a domingo) que contém `today`. */
export function weekStudy(S: State, today: string): WeekStudy {
  const monday = weekStart(today), dates = Array.from({ length: 7 }, (_, k) => addDays(monday, k));
  const perDay = dates.map(() => 0), by = new Map<string, number>();
  for (const s of S.est.ses) {
    const k = dates.indexOf(s.dia);
    if (k < 0) continue;
    perDay[k] += s.min;
    by.set(s.t, (by.get(s.t) || 0) + s.min);
  }
  const byTopic = [...by].map(([t, min]) => ({ t, n: topicName(S, t), cat: topicCat(S, t), min })).sort((a, b) => b.min - a.min);
  return { monday, dates, perDay, total: perDay.reduce((a, b) => a + b, 0), meta: S.est.meta, byTopic };
}

/** Dias seguidos com estudo, terminando hoje (ou ontem, se hoje ainda não estudou). */
export function studyStreak(S: State, today: string): number {
  const days = new Set(S.est.ses.map((s) => s.dia));
  let d = days.has(today) ? today : addDays(today, -1), n = 0;
  while (days.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

/** Sessões mais recentes primeiro. */
export const recentSessions = (S: State, n = 20) =>
  [...S.est.ses].sort((a, b) => b.dia.localeCompare(a.dia) || +b.id.slice(1) - +a.id.slice(1)).slice(0, n);

/** "45 min", "1h", "1h05". */
export function fmtDur(min: number): string {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`;
}
