import { daysUntil } from './concursos';
import type { Cefr, CheckItem, Futuro, Intercambio, State, TituloCat } from './types';

export const CEFR: Exclude<Cefr, ''>[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
export const TITULO_LABEL: Record<TituloCat, string> = {
  ic: 'Iniciação científica', art: 'Artigo', evt: 'Evento', tcc: 'TCC', out: 'Outro',
};

/** Id novo e único dentro do estado (usa o mesmo contador das tentativas). */
export const newId = (S: State, prefix = 'u') => prefix + ++S.seq;

/** O meu nível atende ao exigido? null quando algum dos dois não foi informado. */
export function meetsLevel(req: Cefr, mine: Cefr): boolean | null {
  if (!req || !mine) return null;
  return CEFR.indexOf(mine) >= CEFR.indexOf(req);
}

/** Quantos níveis faltam (0 = já atende). null se não dá para saber. */
export function levelsShort(req: Cefr, mine: Cefr): number | null {
  if (!req || !mine) return null;
  return Math.max(0, CEFR.indexOf(req) - CEFR.indexOf(mine));
}

export interface TitlesScore { done: number; planned: number; max: number | null; capped: number }
/**
 * Pontuação estimada na prova de títulos: soma dos itens marcados (done) e de todos (planned).
 * O teto do edital (titMax), se informado, limita a nota que conta (capped).
 */
export function titlesScore(f: Futuro): TitlesScore {
  const pts = (x: { pts: number | '' }) => (x.pts === '' || Number.isNaN(+x.pts) ? 0 : Math.max(0, +x.pts));
  const done = f.tit.filter((t) => t.ok).reduce((s, t) => s + pts(t), 0);
  const planned = f.tit.reduce((s, t) => s + pts(t), 0);
  const max = f.titMax === '' || !(+f.titMax > 0) ? null : +f.titMax;
  return { done, planned, max, capped: max == null ? done : Math.min(done, max) };
}

export const progress = (items: CheckItem[]) => ({ done: items.filter((x) => x.ok).length, total: items.length });

/** Editais de intercâmbio em ordem de prazo (sem prazo vai para o fim), com dias até o prazo. */
export function interByDeadline(f: Futuro, today: string): (Intercambio & { days: number | null })[] {
  return f.inter.map((x) => ({ ...x, days: /^\d{4}-\d{2}-\d{2}$/.test(x.prazo) ? daysUntil(x.prazo, today) : null }))
    .sort((a, b) => (a.days ?? 1e9) - (b.days ?? 1e9));
}

/** Itens de checklist com data que vencem de hoje até `days` dias. */
export const checklistDue = (items: CheckItem[], today: string, days = 7) =>
  items.filter((x) => !x.ok && /^\d{4}-\d{2}-\d{2}$/.test(x.d)).map((x) => ({ ...x, days: daysUntil(x.d, today) })).filter((x) => x.days >= 0 && x.days <= days);
