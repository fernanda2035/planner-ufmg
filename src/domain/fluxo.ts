import { COURSES, isMandatory, unlocks } from './curriculum';
import { bySem, isApproved } from './rules';
import type { Course, State } from './types';

/**
 * Fluxograma de pré-requisitos: situação de cada disciplina e o que ela destrava.
 * "Liberada" = todos os pré-requisitos aprovados. "Quase" = o que falta está sendo
 * cursado ou já planejado. "Trancada" = falta algo que nem está planejado.
 */
export type FlowState = 'ap' | 'cur' | 'pl' | 'livre' | 'quase' | 'trancada';

export const FLOW_LABEL: Record<FlowState, string> = {
  ap: 'Aprovada', cur: 'Cursando', pl: 'Planejada', livre: 'Liberada', quase: 'Quase liberada', trancada: 'Trancada',
};

/** Disciplinas que pedem esta como pré-requisito (só as diretas). */
const REV: Record<string, string[]> = {};
for (const c of Object.values(COURSES)) for (const p of c.prereqs) (REV[p] ||= []).push(c.codigo);
export const directUnlocks = (code: string): string[] => [...(REV[code] || [])].sort();

export interface FlowNode {
  c: Course;
  st: FlowState;
  /** Pré-requisitos ainda não aprovados. */
  missing: string[];
  /** Quantas disciplinas dependem desta, direta ou indiretamente. */
  weight: number;
  /** Semestre em que está cursando ou planejada (o mais recente). */
  sem?: string;
}

export function flowNode(S: State, code: string): FlowNode | null {
  const c = COURSES[code];
  if (!c) return null;
  const weight = unlocks(code).size;
  const mine = S.at.filter((a) => a.c === code);
  if (mine.some((a) => a.st === 'ap')) return { c, st: 'ap', missing: [], weight };
  const open = mine.filter((a) => a.st === 'cur' || a.st === 'pl').sort((a, b) => bySem(a.sem, b.sem));
  const missing = c.prereqs.filter((p) => !isApproved(S, p));
  const cur = open.find((a) => a.st === 'cur');
  if (cur) return { c, st: 'cur', missing, weight, sem: cur.sem };
  if (open.length) return { c, st: 'pl', missing, weight, sem: open[open.length - 1].sem };
  if (!missing.length) return { c, st: 'livre', missing, weight };
  const coming = missing.every((p) => S.at.some((a) => a.c === p && (a.st === 'cur' || a.st === 'pl')));
  return { c, st: coming ? 'quase' : 'trancada', missing, weight };
}

/** Obrigatórias (grupos 3 e 4) por período de referência, 1 a 12. */
export function flowColumns(S: State): FlowNode[][] {
  return Array.from({ length: 12 }, (_, k) => Object.values(COURSES)
    .filter((c) => isMandatory(c.grupo) && c.periodo === k + 1)
    .map((c) => flowNode(S, c.codigo)!)
    .sort((a, b) => b.weight - a.weight || a.c.codigo.localeCompare(b.c.codigo)));
}

export interface FlowSummary { counts: Record<FlowState, number>; total: number; blockers: FlowNode[] }

/**
 * Contagem das obrigatórias por situação e as que mais travam o curso: pendentes
 * (não aprovadas nem em curso) que destravam mais disciplinas.
 */
export function flowSummary(S: State, top = 3): FlowSummary {
  const all = flowColumns(S).flat();
  const counts = { ap: 0, cur: 0, pl: 0, livre: 0, quase: 0, trancada: 0 } as Record<FlowState, number>;
  for (const n of all) counts[n.st]++;
  const blockers = all.filter((n) => n.st !== 'ap' && n.st !== 'cur' && n.weight > 0)
    .sort((a, b) => b.weight - a.weight || (a.c.periodo ?? 0) - (b.c.periodo ?? 0)).slice(0, top);
  return { counts, total: all.length, blockers };
}
