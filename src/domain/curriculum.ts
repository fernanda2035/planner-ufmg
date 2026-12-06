import raw from '../data/curriculo-N-20242.json';
import type { Course, Group } from './types';

export const CURSO = raw.curso;
export const VERSAO = raw.versao;
export const TOTAL_H = raw.total_h;            // 3600
export const MATRICULA_H = raw.matricula_h as [number, number]; // [180, 420]
export const OPTATIVAS_TOTAL_H = raw.optativas_total_h; // 675

export const COURSES: Record<string, Course> = Object.fromEntries(
  (raw.disciplinas as Course[]).map((c) => [c.codigo, c]),
);

export const GROUPS: Record<number, Group> = Object.fromEntries(
  (raw.grupos as Group[]).map((g) => [g.id, g]),
);

/** Grupos que somam nas 675h de optativas. */
export const OPTIONAL_GROUPS = [9, 10, 11, 12, 13, 14, 15, 18];
export const isMandatory = (g: number) => g === 3 || g === 4;

/** Disciplinas úteis para a carreira de perita (marcadas com ★). */
export const PERICIA = new Set([
  'DCC029', 'ELE640', 'DCC043', 'DCC057', 'DCC189', 'DCC212', 'ELT134', 'ELT135',
  'DCC636', 'DCC637', 'DIT001', 'ENG195', 'ENG201', 'ENG202', 'ENG203',
]);

/** Mapa reverso: quem depende de cada disciplina. */
const REV: Record<string, string[]> = {};
for (const c of Object.values(COURSES)) for (const p of c.prereqs) (REV[p] ||= []).push(c.codigo);

const chainMemo: Record<string, Set<string>> = {};
/** Todas as disciplinas que esta destrava (direta ou indiretamente). */
export function unlocks(code: string): Set<string> {
  if (chainMemo[code]) return chainMemo[code];
  const s = new Set<string>();
  const go = (x: string) => (REV[x] || []).forEach((y) => { if (!s.has(y)) { s.add(y); go(y); } });
  go(code);
  return (chainMemo[code] = s);
}
