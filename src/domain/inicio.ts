import { allDates, daysUntil, type ConcursoDate } from './concursos';
import { currentSem } from './routine';
import { prazosOf } from './prazos';
import { gradeStat, info, toMin } from './rules';
import type { Attempt, Concurso, State } from './types';

// ---------- contagem do concurso ----------
export interface Countdown {
  c: Concurso;
  /** Dias até a prova (null se a prova não tem data ou já passou). */
  prova: number | null;
  /** Próxima data que ainda vai acontecer (inscrição, isenção, prova, resultado). */
  next: ConcursoDate | null;
}

function countdownOf(S: State, c: Concurso, today: string): Countdown {
  const next = allDates({ ...S, conc: [c] }, today).find((x) => x.days >= 0) ?? null;
  const prova = c.prova && daysUntil(c.prova, today) >= 0 ? daysUntil(c.prova, today) : null;
  return { c, prova, next };
}

/** Concursos ainda "vivos": têm alguma data por vir, ou ainda não têm datas e não chegaram ao resultado. */
const alive = (k: Countdown) => k.next != null || (!k.c.prova && k.c.st !== 'res' && k.c.st !== 'prova');
/** Mais urgente primeiro: data mais próxima; sem data, por último. */
const byUrgency = (a: Countdown, b: Countdown) => (a.next?.days ?? 1e9) - (b.next?.days ?? 1e9);

/**
 * Para o Início: o concurso-alvo mais urgente e o próximo concurso de treino.
 * "Alvo" é o marcado como alvo (ex.: o de perícia); "treino" são os demais.
 */
export function concursoFocus(S: State, today: string): { alvo: Countdown | null; treino: Countdown | null } {
  const all = S.conc.map((c) => countdownOf(S, c, today)).filter(alive).sort(byUrgency);
  return { alvo: all.find((k) => k.c.alvo) ?? null, treino: all.find((k) => !k.c.alvo) ?? null };
}

/** "hoje", "amanhã", "em 5 dias". */
export const inDays = (d: number) => (d === 0 ? 'hoje' : d === 1 ? 'amanhã' : `em ${d} dias`);

// ---------- matérias do semestre atual ----------
/**
 * Limite de faltas em encontros: 25% da carga horária, dividido pela duração média de uma aula
 * (horários da turma; sem horário, aula de 100 min).
 */
export function absenceLimit(a: Attempt): number {
  const ch = info(a).ch;
  const dur = a.h?.length ? a.h.reduce((s, x) => s + toMin(x.f) - toMin(x.i), 0) / a.h.length / 60 : 100 / 60;
  return Math.floor((ch * 0.25) / dur);
}

export type Risk = 'ok' | 'warn' | 'bad';
export interface SubjectCard {
  a: Attempt; code: string; title: string;
  /** Média atual na escala de 100 (parciais já lançadas), ou null. */
  media: number | null;
  falt: number; lim: number;
  /** Próxima tarefa com data, ainda não feita, de hoje em diante. */
  next: { t: string; d: string; days: number } | null;
  risk: Risk;
  why: string[];
}

/**
 * Um cartão por matéria "cursando" do semestre atual (ou planejada, se nada está em curso),
 * com o que importa no dia a dia: média, faltas e próxima entrega. Mais apertadas primeiro.
 */
export function semesterCards(S: State, today: string): { sem: string; cards: SubjectCard[] } {
  const sem = currentSem(S);
  const inSem = S.at.filter((a) => a.sem === sem);
  const list = inSem.some((a) => a.st === 'cur') ? inSem.filter((a) => a.st === 'cur') : inSem.filter((a) => a.st === 'pl');
  const rank: Record<Risk, number> = { bad: 0, warn: 1, ok: 2 };
  const cards = list.map((a): SubjectCard => {
    const i = info(a), media = gradeStat(a).pct, lim = absenceLimit(a);
    const next = prazosOf([a]).filter((p) => !p.done && daysUntil(p.date, today) >= 0)
      .map((p) => ({ t: p.kind === 'prova' ? `📝 ${p.label}` : p.label, d: p.date, days: daysUntil(p.date, today) }))[0] ?? null;
    const why: string[] = [];
    let risk: Risk = 'ok';
    const up = (r: Risk, w: string) => { why.push(w); if (rank[r] < rank[risk]) risk = r; };
    if (lim > 0 && a.falt >= lim) up('bad', 'faltas no limite');
    else if (lim > 0 && a.falt >= lim * 0.75) up('warn', 'faltas perto do limite');
    if (media != null && media < 60) up('bad', 'média abaixo de 60');
    if (next && next.days <= 2) up('warn', `${next.t.startsWith('📝') ? 'prova' : 'entrega'} ${inDays(next.days)}`);
    return { a, code: a.c, title: i.t, media, falt: a.falt, lim, next, risk, why };
  }).sort((x, y) => rank[x.risk] - rank[y.risk] || x.code.localeCompare(y.code));
  return { sem, cards };
}
