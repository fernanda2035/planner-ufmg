import raw from '../data/edital-pcmg-perito-2024.json';
import { addDays } from './agenda';
import { daysUntil } from './concursos';
import { ufmgId } from './estudo';
import { upcomingPrazos } from './prazos';
import type { QuestionLog, State } from './types';

/**
 * Edital verticalizado (Perito Criminal PCMG, Área II): tópicos estudados, revisões
 * espaçadas (1, 7 e 30 dias, só como lembrete), questões resolvidas e a sugestão
 * "o que estudar agora".
 */
export interface EditalDisc { id: string; n: string; mod: string; q: number; t: string[] }
export const EDITAL = raw as { id: string; nome: string; edital: string; fonte: string; aviso: string; disc: EditalDisc[] };
export const TOTAL_Q = EDITAL.disc.reduce((s, d) => s + d.q, 0);
export const edId = (dc: string) => 'ed:' + dc;
export const discOf = (dc: string) => EDITAL.disc.find((d) => d.id === dc);
export const topicKey = (dc: string, k: number) => `${dc}:${k}`;
export function topicName(key: string): string {
  const [dc, k] = key.split(':');
  return discOf(dc)?.t[+k] ?? key;
}

/** Dias depois do estudo (ou da última revisão) em que cada revisão vence. */
export const REVIEW_DAYS = [1, 7, 30];

/** Marca o tópico como estudado hoje (estudar de novo recomeça a contagem da próxima revisão). */
export function markStudied(S: State, key: string, dia: string) {
  const [dc, k] = key.split(':');
  if (!discOf(dc)?.t[+k]) return;
  const cur = S.est.ed[key];
  S.est.ed[key] = { d: dia, n: cur?.n ?? 0 };
}
export function unmarkStudied(S: State, key: string) { delete S.est.ed[key]; }

/** Revisão feita: passa para a próxima (1 → 7 → 30 dias). */
export function markReviewed(S: State, key: string, dia: string) {
  const p = S.est.ed[key];
  if (p) { p.n = Math.min(REVIEW_DAYS.length, p.n + 1); p.d = dia; }
}

export const nextReview = (p: { d: string; n: number }): string | null => (p.n >= REVIEW_DAYS.length ? null : addDays(p.d, REVIEW_DAYS[p.n]));

export interface DueReview { key: string; dc: string; disc: string; topic: string; due: string; late: number; n: number }
/** Revisões vencidas até hoje, as mais atrasadas primeiro. */
export function dueReviews(S: State, today: string): DueReview[] {
  const out: DueReview[] = [];
  for (const [key, p] of Object.entries(S.est.ed)) {
    const due = nextReview(p), dc = key.split(':')[0];
    if (!due || due > today || !discOf(dc)) continue;
    out.push({ key, dc, disc: discOf(dc)!.n, topic: topicName(key), due, late: -daysUntil(due, today), n: p.n });
  }
  return out.sort((a, b) => b.late - a.late || a.key.localeCompare(b.key));
}

/** Questões resolvidas. Certas não passam das feitas; zero feitas não entra. */
export function addQuestions(S: State, dc: string, dia: string, f: number, c: number): QuestionLog | null {
  const feitas = Math.round(f), certas = Math.round(c);
  if (!discOf(dc) || !(feitas >= 1) || feitas > 1000 || !(certas >= 0) || certas > feitas || !/^\d{4}-\d{2}-\d{2}$/.test(dia)) return null;
  const q: QuestionLog = { id: 'e' + ++S.seq, dc, dia, f: feitas, c: certas };
  S.est.q.push(q);
  return q;
}

export interface DiscStat {
  d: EditalDisc; done: number; total: number; pct: number;
  f: number; c: number; acc: number | null;
  /** Dias desde o último estudo, revisão, questão ou cronômetro nesta disciplina (null = nunca). */
  idle: number | null;
}
export function discStats(S: State, today: string): DiscStat[] {
  return EDITAL.disc.map((d) => {
    const keys = d.t.map((_, k) => topicKey(d.id, k)).filter((k) => S.est.ed[k]);
    const qs = S.est.q.filter((q) => q.dc === d.id);
    const f = qs.reduce((s, q) => s + q.f, 0), c = qs.reduce((s, q) => s + q.c, 0);
    const dates = [...keys.map((k) => S.est.ed[k].d), ...qs.map((q) => q.dia), ...S.est.ses.filter((x) => x.t === edId(d.id)).map((x) => x.dia)].sort();
    const last = dates[dates.length - 1];
    return { d, done: keys.length, total: d.t.length, pct: keys.length / d.t.length, f, c, acc: f ? c / f : null, idle: last ? daysUntil(today, last) : null };
  });
}

/** Resumo geral: tópicos vistos, ponderado pelo número de questões de cada disciplina. */
export function editalSummary(S: State, today: string) {
  const st = discStats(S, today);
  const done = st.reduce((s, x) => s + x.done, 0), total = st.reduce((s, x) => s + x.total, 0);
  const weighted = st.reduce((s, x) => s + x.pct * x.d.q, 0) / TOTAL_Q;
  const f = st.reduce((s, x) => s + x.f, 0), c = st.reduce((s, x) => s + x.c, 0);
  return { done, total, weighted, f, c, acc: f ? c / f : null };
}

export interface Suggestion { t: string; label: string; why: string; kind: 'prova' | 'revisao' | 'edital' }
/**
 * O que estudar agora: prova da UFMG em até 3 dias vem primeiro; depois revisões vencidas;
 * depois as disciplinas do edital que mais pesam e estão menos vistas, com acerto baixo ou paradas.
 */
export function suggestNext(S: State, today: string, n = 3): Suggestion[] {
  const out: Suggestion[] = [];
  for (const p of upcomingPrazos(S, today, 3)) if (p.kind === 'prova' && !out.some((x) => x.t === ufmgId(p.c)))
    out.push({ t: ufmgId(p.c), label: p.title, why: `${p.label} ${p.days === 0 ? 'hoje' : p.days === 1 ? 'amanhã' : `em ${p.days} dias`}`, kind: 'prova' });
  const rev = dueReviews(S, today);
  if (rev.length) out.push({ t: edId(rev[0].dc), label: rev[0].disc, why: `revisar “${rev[0].topic}”` + (rev.length > 1 ? ` (+${rev.length - 1})` : ''), kind: 'revisao' });
  const scored = discStats(S, today).map((x) => {
    const w = x.d.q / TOTAL_Q;
    const gap = 1 - x.pct;
    const weak = x.acc != null && x.f >= 10 && x.acc < 0.7 ? 0.7 - x.acc : 0;
    const idle = x.idle == null ? 0.5 : Math.min(1, x.idle / 21);
    const why = weak > 0 ? `acerto de ${Math.round(x.acc! * 100)}%` : x.done === 0 ? `${x.d.q} questões na prova, nada visto ainda`
      : x.idle != null && x.idle >= 14 ? `parada há ${x.idle} dias` : `${Math.round(x.pct * 100)}% dos tópicos vistos`;
    return { x, s: w * (gap + weak * 2 + idle * 0.5), why };
  }).sort((a, b) => b.s - a.s);
  for (const { x, why } of scored) {
    if (out.length >= n) break;
    if (!out.some((o) => o.t === edId(x.d.id))) out.push({ t: edId(x.d.id), label: x.d.n, why, kind: 'edital' });
  }
  return out.slice(0, n);
}
