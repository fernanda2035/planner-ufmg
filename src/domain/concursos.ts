import { norm } from './grade';
import type { Concurso, ConcursoDateKey, State } from './types';

export const DATE_LABEL: Record<ConcursoDateKey, string> = {
  insI: 'Início das inscrições', insF: 'Fim das inscrições', isen: 'Pedido de isenção (CadÚnico)', prova: 'Prova', res: 'Resultado',
};
const KEYS = Object.keys(DATE_LABEL) as ConcursoDateKey[];
const YMD = /^\d{4}-\d{2}-\d{2}$/;

export function newConcurso(S: State, extra: Partial<Concurso> = {}): Concurso {
  const c: Concurso = {
    id: 'c' + ++S.seq, org: '', cargo: '', area: '', banca: '', uf: '', nivel: 'Superior', edital: '',
    alvo: true, st: 'aut', notas: [], total: '', corte: '', pos: '', ...extra,
  };
  S.conc.push(c);
  return c;
}

export function removeConcurso(S: State, id: string): void {
  S.conc = S.conc.filter((c) => c.id !== id);
  if (S.fut.titConc === id) S.fut.titConc = '';
}

/**
 * Só devolve links http(s). Bloqueia `javascript:`, `data:` e afins, que o React
 * não impede num href e viriam de um backup importado ou de texto colado.
 */
export function safeUrl(u: string | undefined): string | null {
  const s = (u || '').trim();
  if (!s) return null;
  try { const x = new URL(s); return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : null; } catch { return null; }
}

/** Problemas do cadastro, em português. */
export function validateConcurso(c: Concurso): string[] {
  const e: string[] = [];
  if (!c.org.trim() && !c.cargo.trim()) e.push('Preencha o órgão ou o cargo.');
  if (c.edital.trim() && !safeUrl(c.edital)) e.push('O link do edital precisa começar com https://.');
  for (const k of KEYS) if (c[k] && !YMD.test(c[k]!)) e.push(`Data inválida em “${DATE_LABEL[k]}”.`);
  if (c.insI && c.insF && c.insF < c.insI) e.push('O fim das inscrições está antes do início.');
  if (c.prova && c.res && c.res < c.prova) e.push('O resultado está antes da prova.');
  return e;
}

/** Dias corridos de `today` até `date` (ambos AAAA-MM-DD, sem fuso). Negativo = já passou. */
export function daysUntil(date: string, today: string): number {
  const t = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  return Math.round((t(date) - t(today)) / 86400000);
}

/** Data local de hoje em AAAA-MM-DD. */
export const todayYmd = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export interface ConcursoDate { c: Concurso; k: ConcursoDateKey; label: string; date: string; days: number }

/** Todas as datas preenchidas de todos os concursos, em ordem. */
export function allDates(S: State, today: string): ConcursoDate[] {
  return S.conc.flatMap((c) => KEYS.filter((k) => c[k] && YMD.test(c[k]!))
    .map((k) => ({ c, k, label: DATE_LABEL[k], date: c[k]!, days: daysUntil(c[k]!, today) })))
    .sort((a, b) => a.date.localeCompare(b.date) || KEYS.indexOf(a.k) - KEYS.indexOf(b.k));
}

/** O que vence de hoje até daqui a `days` dias (padrão 7). */
export const dueSoon = (S: State, today: string, days = 7) => allDates(S, today).filter((x) => x.days >= 0 && x.days <= days);

/** Nota total: a digitada vence; senão, a soma das disciplinas preenchidas. */
export function totalScore(c: Concurso): number | null {
  if (c.total !== '' && c.total != null && !Number.isNaN(+c.total)) return +c.total;
  const f = c.notas.filter((x) => x.n !== '' && !Number.isNaN(+x.n));
  return f.length ? Math.round(f.reduce((s, x) => s + +x.n, 0) * 100) / 100 : null;
}

/** true/false quando há total e corte; null se falta algum. */
export function passedCut(c: Concurso): boolean | null {
  const t = totalScore(c);
  if (t == null || c.corte === '' || c.corte == null) return null;
  return t >= +c.corte;
}

export interface EvoPoint { id: string; label: string; date: string; pct: number }
export interface EvoSeries { disc: string; points: EvoPoint[] }

/**
 * Evolução por disciplina ao longo das provas feitas, em % da nota máxima
 * (máximo em branco = 100). Junta nomes iguais sem diferenciar acento e caixa.
 */
export function evolution(S: State): EvoSeries[] {
  const done = S.conc.filter((c) => c.prova && YMD.test(c.prova)).sort((a, b) => a.prova!.localeCompare(b.prova!));
  const by = new Map<string, EvoSeries>();
  for (const c of done) for (const x of c.notas) {
    if (!x.disc.trim() || x.n === '' || Number.isNaN(+x.n)) continue;
    const max = x.max === '' || !(+x.max > 0) ? 100 : +x.max;
    const key = norm(x.disc);
    if (!by.has(key)) by.set(key, { disc: x.disc.trim(), points: [] });
    by.get(key)!.points.push({ id: c.id, label: c.org || c.cargo, date: c.prova!, pct: Math.round((+x.n / max) * 1000) / 10 });
  }
  return [...by.values()].sort((a, b) => b.points.length - a.points.length || a.disc.localeCompare(b.disc));
}

/** Datas dos concursos como eventos de dia inteiro do iCalendar (sem notas). */
export function concursoIcsEvents(S: State, stamp: string, tx: (s: string) => string): string[] {
  const L: string[] = [];
  for (const c of S.conc) for (const k of KEYS) {
    const d = c[k];
    if (!d || !YMD.test(d)) continue;
    const end = new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10) + 1));
    const ymdEnd = end.toISOString().slice(0, 10).replace(/-/g, '');
    const name = [c.org, c.cargo].filter(Boolean).join(' · ') || 'Concurso';
    L.push('BEGIN:VEVENT', `UID:conc-${c.id}-${k}@planner-ufmg`, 'DTSTAMP:' + stamp,
      'DTSTART;VALUE=DATE:' + d.replace(/-/g, ''), 'DTEND;VALUE=DATE:' + ymdEnd, 'SUMMARY:' + tx(`${DATE_LABEL[k]}: ${name}`));
    const link = safeUrl(c.edital);
    if (link) L.push('URL:' + link);
    L.push('END:VEVENT');
  }
  return L;
}
