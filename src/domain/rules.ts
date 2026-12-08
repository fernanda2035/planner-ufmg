import { COURSES, GROUPS, OPTIONAL_GROUPS, OPTATIVAS_TOTAL_H, isMandatory, unlocks } from './curriculum';
import { ROUTINE_LABEL, type Attempt, type Campus, type Course, type RoutineBlock, type RoutineType, type Slot, type State, type Status, type Weekday } from './types';

export const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

// ---------- tempo e semestres ----------
export const toMin = (s: string) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };

export function semKey(s: string): number {
  if (s === 'Aproveitamento') return 1;
  const m = /(\d{4})\/(\d)/.exec(s || '');
  return m ? +m[1] * 10 + +m[2] : 0;
}
export const bySem = (a: string, b: string) => semKey(a) - semKey(b);
export function nextSem(s: string): string {
  const k = semKey(s);
  if (k < 10) return '2027/1';
  const y = Math.floor(k / 10), n = k % 10;
  return n === 1 ? `${y}/2` : `${y + 1}/1`;
}

// ---------- informações de uma tentativa ----------
export interface CourseInfo { c: string; t: string; ch: number; g: number; p: number; pre: string[]; fora: boolean }
export function info(a: Attempt): CourseInfo {
  const c: Course | undefined = COURSES[a.c];
  if (c) return { c: c.codigo, t: c.nome, ch: c.ch, g: c.grupo, p: c.periodo ?? 0, pre: c.prereqs, fora: false };
  return { c: a.c, t: a.t || a.c, ch: Number(a.ch) || 0, g: Number(a.g) || 16, p: 0, pre: [], fora: true };
}

const RANK: Record<Status, number> = { ap: 6, cur: 5, pl: 4, rp: 2, rf: 2, tr: 1 };
export const isApproved = (S: State, code: string) => S.at.some((a) => a.c === code && a.st === 'ap');
export function bestStatus(S: State, code: string): Status | null {
  let b: Status | null = null;
  for (const a of S.at) if (a.c === code && (!b || RANK[a.st] > RANK[b])) b = a.st;
  return b;
}
export const semItems = (S: State, sem: string) => S.at.filter((a) => a.sem === sem && (a.st === 'pl' || a.st === 'cur'));

// ---------- integralização ----------
export interface Integration { by: Record<number, number>; opt: number; total: number }
/** Horas integralizadas por grupo. `includePlanned` soma também cursando/planejadas. */
export function integration(S: State, includePlanned = false): Integration {
  const by: Record<number, number> = {}, seen = new Set<string>();
  for (const a of S.at) {
    const ok = a.st === 'ap' || (includePlanned && (a.st === 'cur' || a.st === 'pl'));
    if (!ok || seen.has(a.c)) continue;
    seen.add(a.c);
    const i = info(a);
    by[i.g] = (by[i.g] || 0) + i.ch;
  }
  let opt = 0;
  for (const g of OPTIONAL_GROUPS) opt += Math.min(by[g] || 0, GROUPS[g]?.max_h ?? 0);
  opt = Math.min(opt, OPTATIVAS_TOTAL_H);
  const total = Math.min(by[3] || 0, 2460) + Math.min(by[4] || 0, 165) + opt + Math.min(by[16] || 0, 300);
  return { by, opt, total };
}

// ---------- notas ----------
const filled = (n: number | '' | undefined) => n !== '' && n != null && !Number.isNaN(+n);

export interface GradeStat { mode: 'media' | 'pontos'; D: number; Df: number; O: number; pct: number | null; all: boolean; over: number }
/**
 * Situação das parciais.
 * - Com valores: soma os pontos e converte para a escala de 100 quando o total distribuído não é 100.
 * - Sem valores: cada nota é de 0 a 100 e vale a média simples.
 */
export function gradeStat(a: Attempt): GradeStat {
  const av = a.av || [];
  const hasV = av.some((x) => +x.v > 0);
  const F = av.filter((x) => filled(x.n));
  const all = av.length > 0 && F.length === av.length;
  if (!hasV) {
    const mean = F.length ? F.reduce((s, x) => s + +x.n, 0) / F.length : null;
    return { mode: 'media', D: 0, Df: 0, O: 0, pct: mean, all, over: 0 };
  }
  const D = av.reduce((s, x) => s + (+x.v || 0), 0);
  const Df = F.reduce((s, x) => s + (+x.v || 0), 0);
  const O = F.reduce((s, x) => s + +x.n, 0);
  const over = av.filter((x) => filled(x.n) && +x.v > 0 && +x.n > +x.v).length;
  return { mode: 'pontos', D, Df, O, pct: Df ? (O / Df) * 100 : null, all, over };
}

/** Nota final: a digitada vence; senão, calcula pelas parciais quando todas foram lançadas. */
export function finalGrade(a: Attempt): number | null {
  if (filled(a.nota)) return +a.nota;
  const g = gradeStat(a);
  if (!g.all || g.pct == null) return null;
  const v = g.mode === 'media' ? g.pct : g.D === 100 ? g.O : (g.O / g.D) * 100;
  return Math.round(Math.min(100, v) * 100) / 100;
}

/**
 * NSG oficial da UFMG: Σ(nota × créditos) ÷ Σ créditos das atividades do semestre.
 * Excluídas: trancadas, dispensadas e registros a posteriori (aproveitamentos sem nota).
 * Como créditos = CH ÷ 15, ponderar por CH dá o mesmo resultado.
 */
export function nsg(S: State, sem: string): number | null {
  let n = 0, d = 0;
  for (const a of S.at) {
    if (a.sem !== sem || !['ap', 'rp', 'rf'].includes(a.st)) continue;
    const f = finalGrade(a);
    if (f == null) continue;
    const ch = info(a).ch;
    n += f * ch; d += ch;
  }
  return d ? n / d : null;
}

/** NSG geral: a mesma fórmula sobre todos os semestres. */
export function nsgOverall(S: State): number | null {
  let n = 0, d = 0;
  for (const a of S.at) {
    if (!['ap', 'rp', 'rf'].includes(a.st)) continue;
    const f = finalGrade(a);
    if (f == null) continue;
    const ch = info(a).ch;
    n += f * ch; d += ch;
  }
  return d ? n / d : null;
}

export const allSemesters = (S: State, extra: string[] = []) =>
  [...new Set(S.at.map((a) => a.sem).concat(extra))].sort(bySem);

/** Semestres com NSG abaixo do corte (valor do SIGA vence o calculado). */
export function livesUsed(S: State): string[] {
  const corte = S.cfg.corte ?? 50;
  return allSemesters(S).filter((s) => {
    if (s === 'Anterior' || s === 'Aproveitamento') return false;
    const o = S.siga[s];
    const v = o !== '' && o != null && !Number.isNaN(+String(o).replace(',', '.')) ? +String(o).replace(',', '.') : nsg(S, s);
    return v != null && v < corte;
  });
}

// ---------- pré-requisitos e regra de distância ----------
export type PrereqOk = 'ap' | 'prev' | '';
export function prereqStatus(S: State, code: string, sem: string): { p: string; ok: PrereqOk }[] {
  const c = COURSES[code];
  if (!c) return [];
  return c.prereqs.map((p) => ({
    p,
    ok: isApproved(S, p) ? 'ap'
      : S.at.some((a) => a.c === p && (a.st === 'cur' || a.st === 'pl') && semKey(a.sem) < semKey(sem)) ? 'prev' : '',
  }));
}

/** Período da obrigatória pendente mais antiga antes do semestre. */
export function minPendingPeriod(S: State, sem: string): number {
  const ps = Object.values(COURSES)
    .filter((c) => isMandatory(c.grupo) && !S.at.some((a) => a.c === c.codigo &&
      (a.st === 'ap' || ((a.st === 'cur' || a.st === 'pl') && semKey(a.sem) < semKey(sem)))))
    .map((c) => c.periodo ?? 0);
  return ps.length ? Math.min(...ps) : 0;
}

// ---------- deslocamento e rotina ----------
export function travel(S: State, a: Campus | 'Casa', b: Campus | 'Casa'): number {
  if (a === b || a === 'Online' || b === 'Online') return 0;
  const k = [a, b].sort().join('|');
  const t: Record<string, number> = { 'Casa|Pampulha': S.cfg.cp, 'Casa|Centro': S.cfg.cc, 'Centro|Pampulha': S.cfg.pc };
  return t[k] ?? S.cfg.pc;
}

export interface ClassSlot { a: Attempt; d: Weekday; i: number; f: number; camp: Campus }
export const classSlots = (items: Attempt[]): ClassSlot[] =>
  items.flatMap((a) => (a.h || []).map((h: Slot) => ({ a, d: h.d, i: toMin(h.i), f: toMin(h.f), camp: a.campus || 'Pampulha' })));

export interface RoutineSlot { b: RoutineBlock; d: Weekday; i: number; f: number }
/** Blocos da rotina; os que passam da meia-noite viram dois pedaços. */
export function routineSlots(rot: RoutineBlock[]): RoutineSlot[] {
  const r: RoutineSlot[] = [];
  for (const b of rot) for (const d of b.d) {
    const i = toMin(b.i); let f = toMin(b.f);
    if (f <= i) f += 1440;
    r.push({ b, d, i, f: Math.min(f, 1440) });
    if (f > 1440) r.push({ b, d: ((d + 1) % 7) as Weekday, i: 0, f: f - 1440 });
  }
  return r;
}

/** Aulas que caem em cima de blocos da rotina que não são de estudo. */
export function routineConflicts(rot: RoutineBlock[], slots: ClassSlot[]): { a: Attempt; b: RoutineBlock; d: Weekday }[] {
  const out: { a: Attempt; b: RoutineBlock; d: Weekday }[] = [];
  const rs = routineSlots(rot);
  for (const x of slots) for (const y of rs) if (x.d === y.d && x.i < y.f && y.i < x.f && y.b.t !== 'est') out.push({ a: x.a, b: y.b, d: x.d });
  return out;
}

export type Alert = ['err' | 'warn', string];
export interface Analysis { items: Attempt[]; slots: ClassSlot[]; ch: number; alerts: Alert[]; clash: Set<string> }

/** Revisa a grade de um semestre: carga, choques, pré-requisitos, distância, deslocamento, rotina. */
export function analyse(S: State, sem: string): Analysis {
  const items = semItems(S, sem), slots = classSlots(items), alerts: Alert[] = [], clash = new Set<string>();
  const ch = items.reduce((s, a) => s + info(a).ch, 0);
  const max = S.cfg.coord ? Math.max(S.cfg.max, 420) : 420;
  if (ch > max) alerts.push(['err', `${ch}h passa do limite de ${max}h${S.cfg.coord ? '' : ' (só com autorização do coordenador)'}.`]);
  else if (ch < 180 && items.length) alerts.push(['warn', `${ch}h está abaixo do mínimo de 180h por semestre.`]);

  slots.forEach((x, k) => slots.slice(k + 1).forEach((y) => {
    if (x.d === y.d && x.a !== y.a && x.i < y.f && y.i < x.f) {
      clash.add(x.a.id); clash.add(y.a.id);
      alerts.push(['err', `Choque ${DIAS[x.d]}: ${x.a.c} e ${y.a.c}.`]);
    }
  }));

  for (const a of items) for (const p of prereqStatus(S, a.c, sem)) {
    if (!p.ok) alerts.push(['err', `${a.c} pede ${p.p}, que ainda não foi aprovada.`]);
    else if (p.ok === 'prev') alerts.push(['warn', `${a.c} depende de passar em ${p.p} antes.`]);
  }

  const ob = items.map((a) => COURSES[a.c]).filter((c) => c && isMandatory(c.grupo));
  if (ob.length) {
    const mp = minPendingPeriod(S, sem), mx = Math.max(...ob.map((c) => c.periodo ?? 0));
    if (mx - mp > S.cfg.span) alerts.push(['err', `Distância de períodos: ${mx}º período com pendência no ${mp}º (máx. ${S.cfg.span}).`]);
  }

  for (let d = 1; d <= 6; d++) {
    const ds = slots.filter((s) => s.d === d).sort((a, b) => a.i - b.i);
    for (let k = 1; k < ds.length; k++) {
      const gap = ds[k].i - ds[k - 1].f, t = travel(S, ds[k - 1].camp, ds[k].camp);
      if (gap >= 0 && t > gap) alerts.push(['warn', `${DIAS[d]}: ${ds[k - 1].a.c} (${ds[k - 1].camp}) → ${ds[k].a.c} (${ds[k].camp}) tem ${gap} min, o trajeto leva ~${t} min.`]);
    }
  }

  for (const { a, b, d } of routineConflicts(S.rot, slots)) alerts.push(['warn', `${DIAS[d]}: ${a.c} cai em cima de “${b.n}” (${b.i}–${b.f}).`]);
  for (const a of items) if (!(a.h || []).length) alerts.push(['warn', `${a.c}${a.tu ? ' ' + a.tu : ''} sem horário no mapa (pode ser EAD/semipresencial ou a definir).`]);

  return { items, slots, ch, alerts, clash };
}

// ---------- plano até formar ----------
export interface PlanSemester { sem: string; fixed?: boolean; items: { c: string; t: string; ch: number; g: number }[] }

/**
 * Projeção semestre a semestre: mantém o que já está marcado e distribui o resto
 * respeitando pré-requisitos, distância máxima de períodos e a meta de horas;
 * depois completa optativas e complementares.
 */
export function project(S: State): { out: PlanSemester[]; left: Course[] } {
  const done = new Set(S.at.filter((a) => a.st === 'ap').map((a) => a.c)), out: PlanSemester[] = [];
  const ps = [...new Set(S.at.filter((a) => a.st === 'cur' || a.st === 'pl').map((a) => a.sem))].sort(bySem);
  for (const s of ps) {
    const it = semItems(S, s);
    out.push({ sem: s, fixed: true, items: it.map((a) => { const i = info(a); return { c: a.c, t: i.t, ch: i.ch, g: i.g }; }) });
    it.forEach((a) => done.add(a.c));
  }
  const I = integration(S, true);
  let optR = OPTATIVAS_TOTAL_H - I.opt, compR = 300 - Math.min(I.by[16] || 0, 300);
  const lastReal = ps.filter((s) => semKey(s) >= 10).pop();
  let sem = nextSem(lastReal ?? '2026/2');
  let pend = Object.values(COURSES).filter((c) => isMandatory(c.grupo) && !done.has(c.codigo));
  for (let guard = 0; (pend.length || optR > 0 || compR > 0) && guard < 24; guard++) {
    const mp = pend.length ? Math.min(...pend.map((c) => c.periodo ?? 0)) : 0;
    const av = pend.filter((c) => c.prereqs.every((p) => done.has(p)))
      .sort((a, b) => (a.periodo ?? 0) - (b.periodo ?? 0) || unlocks(b.codigo).size - unlocks(a.codigo).size);
    const pick: Course[] = []; let ch = 0;
    for (const c of av) {
      if ((c.periodo ?? 0) - mp > S.cfg.span || ch + c.ch > S.cfg.alvo) continue;
      pick.push(c); ch += c.ch;
    }
    let room = S.cfg.alvo - ch;
    const fill: PlanSemester['items'] = [];
    if (room >= 30 && optR > 0) { const x = Math.min(optR, Math.floor(room / 30) * 30); fill.push({ c: 'OPT', t: 'Optativas a escolher', ch: x, g: 18 }); optR -= x; room -= x; }
    if (room >= 30 && compR > 0) { const x = Math.min(compR, Math.floor(room / 30) * 30); fill.push({ c: 'FCA', t: 'Formação complementar aberta', ch: x, g: 16 }); compR -= x; }
    if (!pick.length && !fill.length) break;
    pick.forEach((c) => done.add(c.codigo));
    pend = pend.filter((c) => !done.has(c.codigo));
    out.push({ sem, items: pick.map((c) => ({ c: c.codigo, t: c.nome, ch: c.ch, g: c.grupo })).concat(fill) });
    sem = nextSem(sem);
  }
  return { out, left: pend };
}

// ---------- carga semanal ----------
export function weekLoad(S: State, sem: string) {
  const { items, slots } = analyse(S, sem), C = S.cfg;
  let aula = slots.reduce((s, x) => s + (x.f - x.i), 0) / 60;
  aula += items.filter((a) => !(a.h || []).length).reduce((s, a) => s + info(a).ch / 16, 0);
  let desl = 0;
  for (const d of new Set(slots.map((s) => s.d))) {
    const ds = slots.filter((s) => s.d === d).sort((a, b) => a.i - b.i);
    desl += travel(S, 'Casa', ds[0].camp) + travel(S, ds[ds.length - 1].camp, 'Casa');
    for (let k = 1; k < ds.length; k++) desl += travel(S, ds[k - 1].camp, ds[k].camp);
  }
  desl /= 60;
  let parts: [string, number][];
  if (S.rot.length) {
    const by: Record<string, number> = {};
    routineSlots(S.rot).forEach((x) => { by[x.b.t] = (by[x.b.t] || 0) + (x.f - x.i) / 60; });
    parts = [['Sono', C.sono * 7], ...Object.entries(by).map(([t, h]) => [ROUTINE_LABEL[t as RoutineType], h] as [string, number]), ['Aulas', aula], ['Deslocamento', desl]];
  } else {
    parts = [['Sono', C.sono * 7], ['Trabalho', C.trab * C.dias], ['Suas coisas', C.minhas * 7], ['Aulas', aula], ['Estudo extra', aula * C.estudo], ['Deslocamento', desl]];
  }
  const used = parts.reduce((s, p) => s + p[1], 0);
  return { parts, free: 168 - used, aula, desl };
}

/** Campus provável pela sigla do departamento (Direito fica no Centro). */
export const guessCampus = (code: string, demandingCourses = ''): Campus =>
  /^DI[NRPCT]/.test(code) && !/ENGENHARIA/.test(demandingCourses) ? 'Centro' : 'Pampulha';

// ---------- simulador do NSG ----------
/** Semestre mais recente com disciplinas "cursando", ou null. */
export function cursandoSem(S: State): string | null {
  const s = S.at.filter((a) => a.st === 'cur').map((a) => a.sem).sort(bySem);
  return s.length ? s[s.length - 1] : null;
}

export interface SimRow {
  a: Attempt; ch: number;
  /** Nota usada na conta: esperada (prev), senão a final já lançada; null = falta. */
  val: number | null; src: 'prev' | 'final' | null;
  /** Sugestão para o campo vazio: média atual das parciais. */
  sug: number | null;
}
export interface NsgSim {
  rows: SimRow[];
  /** NSG só com as disciplinas que já têm nota. */
  projected: number | null;
  corte: number;
  /** CH das disciplinas ainda sem nota. */
  missingCh: number;
  /** Média mínima nas disciplinas sem nota para chegar ao corte (0 = já garantido); null se não falta nada. */
  need: number | null;
  /** Nem tirando 100 nas que faltam dá para chegar ao corte (ou, sem faltar nada, o NSG ficou abaixo). */
  impossible: boolean;
}

/**
 * Simula o NSG de um semestre com as mesmas regras do nsg():
 * entram cursando, aprovadas e reprovadas (inclusive por infrequência) com nota;
 * ficam de fora trancadas e aproveitamentos/registros sem nota.
 */
export function simulateNsg(S: State, sem: string): NsgSim {
  const corte = S.cfg.corte ?? 50, rows: SimRow[] = [];
  for (const a of S.at) {
    if (a.sem !== sem) continue;
    const ch = info(a).ch;
    if (a.st === 'cur') {
      const prev = filled(a.prev) ? +a.prev! : null, fin = finalGrade(a);
      rows.push({ a, ch, val: prev ?? fin, src: prev != null ? 'prev' : fin != null ? 'final' : null, sug: gradeStat(a).pct });
    } else if (['ap', 'rp', 'rf'].includes(a.st)) {
      const fin = finalGrade(a);
      if (fin != null) rows.push({ a, ch, val: fin, src: 'final', sug: null }); // sem nota = registro a posteriori, fora
    }
  }
  const done = rows.filter((r) => r.val != null);
  const pts = done.reduce((s, r) => s + r.val! * r.ch, 0), doneCh = done.reduce((s, r) => s + r.ch, 0);
  const missingCh = rows.filter((r) => r.val == null).reduce((s, r) => s + r.ch, 0);
  const projected = doneCh ? pts / doneCh : null;
  let need: number | null = null, impossible = false;
  if (missingCh) {
    const raw = (corte * (doneCh + missingCh) - pts) / missingCh;
    need = Math.max(0, raw);
    impossible = raw > 100 + 1e-9;
  } else impossible = projected != null && projected < corte - 1e-9;
  return { rows, projected, corte, missingCh, need, impossible };
}
