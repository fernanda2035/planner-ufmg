import { COURSES, GROUPS, PERICIA, isMandatory, unlocks } from './curriculum';
import type { Offer } from './parsers/oferta';
import { guessCampus, integration, isApproved, minPendingPeriod, prereqStatus, routineSlots, semItems, toMin, travel } from './rules';
import { applyOffer } from './grade';
import type { Attempt, Campus, State } from './types';

/**
 * Modo mágico: monta as melhores grades possíveis com as turmas do mapa de oferta.
 * Regras duras: sem choque, sem cair em cima da rotina (trabalho, turno 99…),
 * tempo de deslocamento entre campi, pré-requisitos, distância de períodos e carga máxima.
 * Entre as válidas, prefere: chegar perto da carga desejada, menos dias no campus,
 * menos janelas, menos deslocamento e disciplinas que fazem o curso andar.
 */
export type MagicFocus = 'dias' | 'avanco';
export interface MagicOpts {
  /** Carga desejada em horas (teto). */
  alvo: number;
  /** Disciplinas que não podem faltar. */
  must: string[];
  /** Respeitar os blocos da rotina que não são de estudo. */
  rotina: boolean;
  /** Manter as planejadas que já estão na grade do semestre. */
  manter: boolean;
  foco: MagicFocus;
}
export interface MagicOption {
  picks: Offer[]; ch: number; days: number; gaps: number; travel: number; score: number;
  /** Dias da semana com aula (1 = segunda … 6 = sábado). */
  dayList: number[];
}
export interface MagicResult {
  options: MagicOption[];
  /** Fora da busca, com o motivo (só as que você marcou como "não pode faltar"). */
  skipped: { c: string; why: string }[];
  /** Quantas disciplinas entraram na busca. */
  considered: number;
  /** A busca parou no limite antes de olhar todas as combinações. */
  parcial: boolean;
}

/** Máximo de disciplinas candidatas e de combinações olhadas (para não travar o celular). */
export const MAGIC_LIMITS = { cands: 18, nodes: 300_000 };

interface Sl { d: number; i: number; f: number; camp: Campus }
interface Cand { c: string; ch: number; bonus: number; turmas: { o: Offer; sl: Sl[] }[] }

const slotsOf = (o: Offer): Sl[] => {
  const camp = guessCampus(o.c, o.cur);
  return o.h.map((h) => ({ d: h.d, i: toMin(h.i), f: toMin(h.f), camp }));
};

/** Quanto a disciplina faz o curso andar: obrigatórias que destravam mais e de períodos anteriores vêm antes. */
function bonusOf(code: string, foco: MagicFocus): number {
  const c = COURSES[code];
  if (!c) return 0;
  if (isMandatory(c.grupo)) return (foco === 'avanco' ? 90 : 40) + Math.min(unlocks(code).size, 30) + (12 - (c.periodo ?? 12)) * 2;
  return PERICIA.has(code) ? 15 : 5;
}

export function magicGrades(S: State, sem: string, offers: Offer[], opts: MagicOpts): MagicResult {
  const limit = S.cfg.coord ? Math.max(S.cfg.max, 420) : 420;
  const cap = Math.min(limit, Math.max(0, opts.alvo));
  const fixed: Attempt[] = semItems(S, sem).filter((a) => a.st === 'cur' || opts.manter);
  const fixedCodes = new Set(fixed.map((a) => a.c));
  const fixedCh = fixed.reduce((s, a) => s + (COURSES[a.c]?.ch ?? a.ch ?? 0), 0);
  const mp = minPendingPeriod(S, sem);
  const done = integration(S, true).by;
  const skipped: MagicResult['skipped'] = [];
  const must = new Set(opts.must.filter((c) => !fixedCodes.has(c)));

  // Turmas por disciplina (só as que têm horário: as sem horário não dá para encaixar).
  const byCode = new Map<string, Offer[]>();
  for (const o of offers) if (o.h.length) (byCode.get(o.c) ?? byCode.set(o.c, []).get(o.c)!).push(o);

  const why = (code: string): string | null => {
    const c = COURSES[code];
    if (isApproved(S, code)) return 'já aprovada';
    if (!byCode.has(code)) return 'sem turma com horário no mapa';
    const pend = prereqStatus(S, code, sem).filter((p) => !p.ok).map((p) => p.p);
    if (pend.length) return `pede ${pend.join(', ')}`;
    if (c && isMandatory(c.grupo) && (c.periodo ?? 0) - mp > S.cfg.span) return `passa da distância de ${S.cfg.span} períodos`;
    return null;
  };

  const cands: Cand[] = [];
  for (const code of byCode.keys()) {
    if (fixedCodes.has(code)) continue;
    const w = why(code), c = COURSES[code];
    if (w) { if (must.has(code)) skipped.push({ c: code, why: w }); continue; }
    if (!must.has(code)) {
      if (!c) continue; // fora do currículo só entra se você pedir
      const g = GROUPS[c.grupo];
      if (!isMandatory(c.grupo) && g && (done[c.grupo] || 0) >= g.max_h) continue; // grupo já completo
    }
    const os = byCode.get(code)!;
    cands.push({ c: code, ch: c?.ch ?? os[0].ch, bonus: bonusOf(code, opts.foco), turmas: os.map((o) => ({ o, sl: slotsOf(o) })) });
  }
  for (const c of must) if (!byCode.has(c) && !skipped.some((s) => s.c === c)) skipped.push({ c, why: why(c) ?? 'sem turma com horário no mapa' });

  const musts = cands.filter((c) => must.has(c.c));
  const free = cands.filter((c) => !must.has(c.c)).sort((a, b) => b.bonus - a.bonus || a.c.localeCompare(b.c))
    .slice(0, Math.max(0, MAGIC_LIMITS.cands - musts.length));

  // Ocupação da semana: aulas fixas e, se pedido, a rotina (menos estudo).
  const week: Sl[][] = Array.from({ length: 7 }, () => []);
  for (const a of fixed) for (const h of a.h || []) week[h.d].push({ d: h.d, i: toMin(h.i), f: toMin(h.f), camp: a.campus || 'Pampulha' });
  const blocked: { d: number; i: number; f: number }[][] = Array.from({ length: 7 }, () => []);
  if (opts.rotina) for (const r of routineSlots(S.rot)) if (r.b.t !== 'est') blocked[r.d].push(r);

  const fits = (sl: Sl[]): boolean => {
    for (const s of sl) {
      if (blocked[s.d].some((b) => s.i < b.f && b.i < s.f)) return false;
      const day = week[s.d];
      if (day.some((x) => s.i < x.f && x.i < s.f)) return false;
      const all = [...day, s, ...sl.filter((y) => y !== s && y.d === s.d)].sort((a, b) => a.i - b.i);
      for (let k = 1; k < all.length; k++) if (all[k].i - all[k - 1].f < travel(S, all[k - 1].camp, all[k].camp)) return false;
    }
    return true;
  };
  const put = (sl: Sl[]) => sl.forEach((s) => week[s.d].push(s));
  const take = (sl: Sl[]) => sl.forEach((s) => { const d = week[s.d]; d.splice(d.lastIndexOf(s), 1); });

  const W = opts.foco === 'avanco' ? { day: 40 } : { day: 100 };
  const best: MagicOption[] = [];
  const sigOf = (p: Offer[]) => p.map((o) => o.c).sort().join(',');
  const chosen: Offer[] = [];
  let ch = fixedCh, bonus = 0, nodes = 0;

  const record = () => {
    if (!chosen.length) return;
    let days = 0, gaps = 0, trav = 0;
    const dayList: number[] = [];
    for (let d = 1; d <= 6; d++) {
      const l = [...week[d]].sort((a, b) => a.i - b.i);
      if (!l.length) continue;
      days++; dayList.push(d);
      for (let k = 1; k < l.length; k++) { gaps += Math.max(0, l[k].i - l[k - 1].f); trav += travel(S, l[k - 1].camp, l[k].camp); }
    }
    const short = Math.max(0, cap - ch);
    const score = days * W.day + (gaps / 60) * 20 + trav + short * 3 - bonus;
    const sig = sigOf(chosen);
    const same = best.findIndex((b) => sigOf(b.picks) === sig);
    if (same >= 0) { if (best[same].score <= score) return; best.splice(same, 1); }
    if (best.length >= 30 && best[best.length - 1].score <= score) return;
    best.push({ picks: [...chosen], ch, days, gaps, travel: trav, score, dayList });
    best.sort((a, b) => a.score - b.score);
    if (best.length > 30) best.pop();
  };

  const addFree = (start: number) => {
    record();
    for (let j = start; j < free.length; j++) {
      const c = free[j];
      if (ch + c.ch > cap) continue;
      for (const t of c.turmas) {
        if (++nodes > MAGIC_LIMITS.nodes) return;
        if (!fits(t.sl)) continue;
        put(t.sl); chosen.push(t.o); ch += c.ch; bonus += c.bonus;
        addFree(j + 1);
        take(t.sl); chosen.pop(); ch -= c.ch; bonus -= c.bonus;
      }
    }
  };
  const addMust = (k: number) => {
    if (k === musts.length) { addFree(0); return; }
    const c = musts[k];
    for (const t of c.turmas) {
      if (++nodes > MAGIC_LIMITS.nodes) return;
      if (!fits(t.sl)) continue;
      put(t.sl); chosen.push(t.o); ch += c.ch; bonus += c.bonus;
      addMust(k + 1);
      take(t.sl); chosen.pop(); ch -= c.ch; bonus -= c.bonus;
    }
  };
  addMust(0);

  return { options: best.slice(0, 3), skipped, considered: musts.length + free.length, parcial: nodes > MAGIC_LIMITS.nodes };
}

/**
 * Usa uma opção do modo mágico na grade do semestre. Sem "manter", tira antes as
 * planejadas do semestre que não estão na opção (cursando nunca sai).
 */
export function applyMagic(S: State, sem: string, opt: MagicOption, manter: boolean): void {
  if (!manter) {
    const keep = new Set(opt.picks.map((o) => o.c));
    S.at = S.at.filter((a) => !(a.sem === sem && a.st === 'pl' && !keep.has(a.c)));
  }
  for (const o of opt.picks) applyOffer(S, sem, o);
}
