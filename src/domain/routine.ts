import { routineSlots, semKey, toMin } from './rules';
import type { RoutineBlock, State, Weekday } from './types';

export type RoutineDraft = Omit<RoutineBlock, 'id'> & { id?: string };

const HM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Problema do bloco, em português, ou null se está tudo certo. */
export function validateRoutine(b: RoutineDraft): string | null {
  if (!b.n.trim()) return 'Dê um nome ao bloco.';
  if (!b.d.length) return 'Escolha pelo menos um dia.';
  if (!HM.test(b.i) || !HM.test(b.f)) return 'Use horários no formato 00:00.';
  if (b.i === b.f) return 'Início e fim não podem ser iguais.';
  return null;
}

/** Cria (id novo) ou atualiza (mesmo id) um bloco da rotina. Dias ficam em ordem e sem repetição. */
export function saveRoutine(S: State, b: RoutineDraft): RoutineBlock {
  const d = [...new Set(b.d)].sort((x, y) => x - y) as Weekday[];
  const clean: Omit<RoutineBlock, 'id'> = { n: b.n.trim(), t: b.t, d, i: b.i, f: b.f, ...(b.l?.trim() ? { l: b.l.trim() } : {}) };
  const old = b.id ? S.rot.find((x) => x.id === b.id) : undefined;
  if (old) {
    delete old.l;
    return Object.assign(old, clean);
  }
  const nb: RoutineBlock = { id: 'r' + ++S.seq, ...clean };
  S.rot.push(nb);
  return nb;
}

export function removeRoutine(S: State, id: string): void {
  S.rot = S.rot.filter((b) => b.id !== id);
}

/** Horas por semana de um bloco (blocos que passam da meia-noite contam inteiros). */
export const routineWeekHours = (b: RoutineBlock) => routineSlots([b]).reduce((s, x) => s + (x.f - x.i), 0) / 60;

/** Duração de um dia do bloco em minutos, atravessando a meia-noite se o fim vier antes do início. */
export const blockMinutes = (i: string, f: string) => { const a = toMin(i), z = toMin(f); return z > a ? z - a : z + 1440 - a; };

/** Semestre "de agora" para a rotina: o que está sendo cursado, senão o primeiro planejado. */
export function currentSem(S: State): string {
  const cur = S.at.filter((a) => a.st === 'cur' && semKey(a.sem) >= 10).map((a) => a.sem).sort((a, b) => semKey(b) - semKey(a));
  if (cur.length) return cur[0];
  const pl = S.at.filter((a) => a.st === 'pl' && semKey(a.sem) >= 10).map((a) => a.sem).sort((a, b) => semKey(a) - semKey(b));
  return pl[0] ?? '2027/1';
}
