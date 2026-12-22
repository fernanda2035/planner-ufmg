import type { ReactNode } from 'react';
import { DIAS } from '../domain/rules';
import type { Weekday } from '../domain/types';

/** Um retângulo no quadro. `full` = cor cheia; `soft` = tom claro com borda; `bad` = choque. */
export interface Blk {
  key: string; d: Weekday; i: number; f: number; label: string; sub?: string; title?: string;
  color: string; kind: 'full' | 'soft' | 'bad'; front?: boolean;
}

const HEAD = 24;
/** Azul obrigatórias e estágio, verde complementar, âmbar optativas. */
export const groupColor = (g: number) => (g === 3 || g === 4 ? 'var(--blue)' : g === 16 ? 'var(--grn)' : 'var(--amb)');
/** Texto escuro sobre âmbar; branco sobre as outras cores cheias. */
const inkOn = (c: string) => (c === 'var(--amb)' ? '#101418' : '#fff');

export default function WeekBoard({ days, blocks, px = 0.8, empty = [18 * 60, 23 * 60], legend, labels, hi: today }: {
  days: Weekday[]; blocks: Blk[]; px?: number; empty?: [number, number]; legend?: ReactNode;
  /** Cabeçalho de cada dia (padrão: Seg, Ter…). `hi` destaca um dia (hoje). */
  labels?: Partial<Record<Weekday, ReactNode>>; hi?: Weekday;
}) {
  const s = blocks.filter((b) => days.includes(b.d));
  const lo = s.length ? Math.floor(Math.min(...s.map((x) => x.i)) / 60) * 60 : empty[0];
  const hi = s.length ? Math.ceil(Math.max(...s.map((x) => x.f)) / 60) * 60 : empty[1];
  const step = (hi - lo) * px > 700 ? 120 : 60;
  const marks = Array.from({ length: Math.floor((hi - lo) / step) + 1 }, (_, k) => lo + k * step);
  const y = (m: number) => (m - lo) * px + HEAD;
  return (
    <div className="card week-wrap">
      <div className="week" style={{ height: (hi - lo) * px + HEAD, gridTemplateColumns: `var(--wk-h) repeat(${days.length}, minmax(var(--wk-c), 1fr))` }}>
        <div className="wk-hours">{marks.map((m) => <span key={m} style={{ top: y(m) }}>{String(m / 60).padStart(2, '0')}h</span>)}</div>
        {days.map((d) => (
          <div key={d} className={'wk-day' + (d === today ? ' wk-today' : '')} aria-current={d === today ? 'date' : undefined}>
            <b className="sm">{labels?.[d] ?? DIAS[d]}</b>
            {marks.map((m) => <i key={m} className="wk-line" style={{ top: y(m) }} />)}
            {s.filter((x) => x.d === d).map((x) => {
              const st = x.kind === 'full'
                ? { background: x.color, borderColor: x.color, color: inkOn(x.color) }
                : { borderColor: x.color, background: `color-mix(in srgb, ${x.color} ${x.kind === 'bad' ? 22 : 15}%, var(--bg))` };
              return (
                <div key={x.key} className={'blk' + (x.kind === 'bad' ? ' bad' : '') + (x.front ? ' front' : '')} title={x.title}
                  style={{ top: y(x.i), height: Math.max(18, (x.f - x.i) * px), ...st }}>
                  <b>{x.label}</b>{x.sub && <span>{x.sub}</span>}
                </div>);
            })}
          </div>))}
      </div>
      {legend && <div className="row sm mut" style={{ marginTop: 8 }}>{legend}</div>}
    </div>
  );
}

export const Key = ({ color, soft, children }: { color: string; soft?: boolean; children: ReactNode }) => (
  <span><span className="dot" style={soft ? { background: `color-mix(in srgb, ${color} 15%, var(--bg))`, border: `2px solid ${color}` } : { background: color }} /> {children}</span>
);
