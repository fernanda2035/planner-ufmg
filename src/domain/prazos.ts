import { daysUntil } from './concursos';
import { info, semItems, toMin } from './rules';
import type { Attempt, Settings, State } from './types';

/**
 * Prazos: provas (avaliações com data) e entregas (tarefas com data) das matérias
 * em curso ou planejadas. Base do cartão do Início e dos lembretes do Google Agenda.
 */
export type PrazoKind = 'prova' | 'entrega';
export interface Prazo {
  key: string; kind: PrazoKind; a: Attempt; c: string; title: string;
  /** "Prova 1", "Lista 3"… */
  label: string;
  date: string; hr?: string;
  /** Já feita: nota lançada (prova) ou tarefa marcada (entrega). */
  done: boolean;
}

const YMD = /^\d{4}-\d{2}-\d{2}$/;
const HM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Todos os prazos com data de uma lista de matérias. */
export function prazosOf(items: Attempt[]): Prazo[] {
  const out: Prazo[] = [];
  for (const a of items) {
    const title = info(a).t;
    a.av.forEach((x, k) => {
      if (x.d && YMD.test(x.d)) out.push({ key: `p${a.id}-${k}`, kind: 'prova', a, c: a.c, title, label: x.nm || 'Avaliação', date: x.d,
        ...(x.hr && HM.test(x.hr) ? { hr: x.hr } : {}), done: x.n !== '' && x.n != null });
    });
    a.it.forEach((x, k) => {
      if (x.d && YMD.test(x.d)) out.push({ key: `t${a.id}-${k}`, kind: 'entrega', a, c: a.c, title, label: x.t, date: x.d, done: x.ok });
    });
  }
  return out.sort((x, y) => x.date.localeCompare(y.date) || (x.hr ?? '99').localeCompare(y.hr ?? '99') || x.c.localeCompare(y.c));
}

/** Próximos prazos ainda não feitos, de hoje até `horizon` dias, entre as matérias em curso ou planejadas. */
export function upcomingPrazos(S: State, today: string, horizon = 21): (Prazo & { days: number })[] {
  const items = S.at.filter((a) => a.st === 'cur' || a.st === 'pl');
  return prazosOf(items).filter((p) => !p.done).map((p) => ({ ...p, days: daysUntil(p.date, today) }))
    .filter((p) => p.days >= 0 && p.days <= horizon);
}

/** Prazos de um semestre (para a agenda). */
export const semPrazos = (S: State, sem: string) => prazosOf(semItems(S, sem));

/**
 * Minutos antes do início para os lembretes (formato do Google Agenda).
 * Dia inteiro: o início é a meia-noite, então "véspera às 19h" = 5h antes.
 * Com hora: véspera no horário escolhido e, se `ld`, às 7h do dia (ou 1h antes, se a prova for cedo).
 */
export function reminderMinutes(cfg: Pick<Settings, 'lv' | 'ld'>, hr?: string): number[] {
  const out: number[] = [];
  const v = cfg.lv && HM.test(cfg.lv) ? toMin(cfg.lv) : null;
  if (!hr) { if (v != null) out.push(24 * 60 - v); return out; }
  const start = toMin(hr);
  if (v != null) out.push(start + 24 * 60 - v);
  if (cfg.ld) out.push(start - 7 * 60 >= 60 ? start - 7 * 60 : 60);
  return [...new Set(out)].filter((m) => m > 0 && m <= 40320).sort((a, b) => b - a);
}
