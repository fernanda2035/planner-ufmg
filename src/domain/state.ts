import { COURSES } from './curriculum';
import type { Hist } from './parsers/historico';
import type { Attempt, Futuro, State, Status } from './types';
import { emptyState } from './types';

export function newAttempt(S: State, c: string, sem: string, st: Status, extra: Partial<Attempt> = {}): Attempt {
  const a: Attempt = { id: 'a' + ++S.seq, c, sem, st, nota: '', falt: 0, av: [], it: [], ...extra };
  S.at.push(a);
  return a;
}

const titleCase = (t: string) =>
  t.toLowerCase().replace(/(^|\s)(\p{L})/gu, (_m, a, b) => a + b.toUpperCase());

/**
 * Aplica um histórico do SIGA: substitui os semestres que vierem nele,
 * mantendo parciais, faltas e checklist de tentativas já existentes.
 */
export function applyHistory(S: State, H: Hist): void {
  const sems = new Set(H.at.map((h) => h.sem)), codes = new Set(H.at.map((h) => h.c)), old = S.at;
  S.at = old.filter((a) => !sems.has(a.sem) && !(a.sem === 'Anterior' && codes.has(a.c)));
  for (const h of H.at) {
    const x = old.find((a) => a.c === h.c && a.sem === h.sem) || ({ id: 'a' + ++S.seq, falt: 0, av: [], it: [] } as unknown as Attempt);
    Object.assign(x, { c: h.c, sem: h.sem, st: h.st, nota: h.nota });
    if (!COURSES[h.c]) { x.t = x.t || titleCase(h.t || h.c); x.ch = h.ch; x.g = x.g || (h.cl === 'OP' ? 18 : 16); }
    S.at.push(x);
  }
  Object.assign(S.siga, H.nsg || {});
}

/** Garante campos novos em estados salvos por versões antigas. */
export function normalize(raw: unknown): State {
  const base = emptyState();
  if (!raw || typeof raw !== 'object') return base;
  const s = raw as Partial<State>;
  const fut = (s.fut || {}) as Partial<Futuro>;
  return {
    ...base, ...s, cfg: { ...base.cfg, ...(s.cfg || {}) }, at: s.at || [], rot: s.rot || [], cal: s.cal || {}, siga: s.siga || {},
    conc: Array.isArray(s.conc) ? s.conc.map((c) => ({ ...c, notas: Array.isArray(c.notas) ? c.notas : [] })) : [],
    fut: { ...base.fut, ...fut },
    est: {
      ...base.est, ...(s.est || {}),
      temas: Array.isArray(s.est?.temas) ? s.est!.temas : [], ses: Array.isArray(s.est?.ses) ? s.est!.ses : [],
      ed: s.est?.ed && typeof s.est.ed === 'object' ? s.est.ed : {}, q: Array.isArray(s.est?.q) ? s.est!.q : [],
    },
  };
}
