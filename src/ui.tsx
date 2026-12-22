import type { ReactNode } from 'react';

/** Peças visuais compartilhadas pelas telas: números, cartões, ícones e o mascote. */

export const fx = (v: number | null | undefined, d = 2) => (v == null ? '—' : v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }));
export const num = (v: string): number | '' => { const n = +v.replace(',', '.'); return v.trim() === '' || Number.isNaN(n) ? '' : n; };

/** Baixa um arquivo gerado no navegador (funciona rodando localmente). */
export function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={'card ' + className}>{children}</div>;
}

export function Bar({ v, ghost, max, color }: { v: number; ghost: number; max: number; color: string }) {
  const w = (x: number) => `${Math.min(100, (x / Math.max(max, 1)) * 100)}%`;
  return <div className="bar"><i className="ghost" style={{ width: w(ghost), background: color }} /><i style={{ width: w(v), background: color }} /></div>;
}

/** Anel de progresso (0–1). O conteúdo vai no meio. */
export function Ring({ value, size = 64, stroke = 8, color = 'var(--blue)', children }: { value: number; size?: number; stroke?: number; color?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, v = Math.max(0, Math.min(1, value));
  return (
    <span className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={`${c * v} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      {children != null && <span className="ring-in">{children}</span>}
    </span>
  );
}

// ---------- ícones (traço, 24×24, herdam a cor do texto) ----------
const P: Record<string, ReactNode> = {
  home: <><path d="M3 11.5 12 4l9 7.5" /><path d="M5.5 10v9.5h13V10" /><path d="M10 19.5v-5h4v5" /></>,
  book: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" /><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" /></>,
  timer: <><circle cx="12" cy="13.5" r="7.5" /><path d="M12 13.5V9.5M9.5 2.5h5M19 6l1.5-1.5" /></>,
  trophy: <><path d="M7 4h10v5a5 5 0 0 1-10 0z" /><path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5A3.5 3.5 0 0 1 16.5 11M12 14v4M8 21h8M9.5 18h5" /></>,
  grid: <><rect x="3.5" y="3.5" width="7" height="7" rx="2" /><rect x="13.5" y="3.5" width="7" height="7" rx="2" /><rect x="3.5" y="13.5" width="7" height="7" rx="2" /><rect x="13.5" y="13.5" width="7" height="7" rx="2" /></>,
  table: <><rect x="3.5" y="4.5" width="17" height="15" rx="2.5" /><path d="M3.5 9.5h17M9 9.5v10M15 9.5v10" /></>,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  map: <><path d="M4 18h5l6-12h5" /><circle cx="4" cy="18" r="2" /><circle cx="20" cy="6" r="2" /></>,
  flag: <><path d="M5 21V4M5 4h11l-2 4 2 4H5" /></>,
  rocket: <><path d="M12 15c-2-2-3-5-1-9 2-3 6-3 8-3 0 2 0 6-3 8-4 2-7 1-9-1" /><path d="M9 13l-4 1 2-4M11 15l-1 4 4-2" /><circle cx="15" cy="8" r="1.3" /></>,
  calendar: <><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  user: <><circle cx="12" cy="8.5" r="4" /><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" /></>,
  chevron: <path d="m9 5 7 7-7 7" />,
  back: <path d="m15 5-7 7 7 7" />,
  sync: <><path d="M20 11a8 8 0 0 0-14.3-4.5L4 8.5M4 4v4.5h4.5" /><path d="M4 13a8 8 0 0 0 14.3 4.5L20 15.5M20 20v-4.5h-4.5" /></>,
};
export type IconName = keyof typeof P;
export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return <svg className="ico" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[name]}</svg>;
}

// ---------- mascote: o trenzinho do metrô ----------
export type Mood = 'feliz' | 'sono' | 'festa';
/** Trenzinho azul com rosto. Decorativo: sempre acompanhado de texto. */
export function Trem({ mood = 'feliz', size = 96 }: { mood?: Mood; size?: number }) {
  return (
    <svg className={'trem trem-' + mood} width={size} height={size * 0.8} viewBox="0 0 120 96" aria-hidden="true">
      <ellipse cx="60" cy="90" rx="40" ry="4" fill="var(--track)" />
      <path d="M22 78h76" stroke="var(--mut)" strokeWidth="3" strokeLinecap="round" />
      <g className="trem-corpo">
        <rect x="18" y="14" width="84" height="58" rx="20" fill="var(--blue)" />
        <rect x="18" y="56" width="84" height="16" rx="8" fill="var(--blue-d)" />
        <rect x="28" y="22" width="64" height="26" rx="12" fill="#fff" />
        {mood === 'sono'
          ? <><path d="M42 35q5 4 10 0M68 35q5 4 10 0" stroke="var(--ink-fixed)" strokeWidth="3" fill="none" strokeLinecap="round" /><text x="94" y="14" className="trem-z">z</text></>
          : <><circle cx="47" cy="34" r="5" fill="var(--ink-fixed)" /><circle cx="73" cy="34" r="5" fill="var(--ink-fixed)" /><circle cx="49" cy="32" r="1.6" fill="#fff" /><circle cx="75" cy="32" r="1.6" fill="#fff" /></>}
        <path d={mood === 'festa' ? 'M52 41q8 8 16 0z' : 'M54 42q6 4 12 0'} stroke="var(--ink-fixed)" strokeWidth="2.6" fill={mood === 'festa' ? 'var(--red)' : 'none'} strokeLinecap="round" />
        <circle cx="38" cy="42" r="3.5" fill="#ff9db0" opacity=".8" /><circle cx="82" cy="42" r="3.5" fill="#ff9db0" opacity=".8" />
        <circle cx="34" cy="64" r="4" fill="var(--amb)" /><circle cx="86" cy="64" r="4" fill="var(--amb)" />
      </g>
      <circle cx="38" cy="78" r="7" fill="var(--ink)" /><circle cx="82" cy="78" r="7" fill="var(--ink)" />
      <circle cx="38" cy="78" r="2.5" fill="var(--bg)" /><circle cx="82" cy="78" r="2.5" fill="var(--bg)" />
      {mood === 'festa' && <g className="trem-confete"><rect x="8" y="10" width="6" height="6" rx="1" fill="var(--amb)" /><rect x="106" y="20" width="6" height="6" rx="1" fill="var(--grn)" /><circle cx="110" cy="6" r="3" fill="var(--red)" /><circle cx="12" cy="34" r="3" fill="var(--blue)" /></g>}
    </svg>
  );
}

/** Tela vazia simpática: mascote, frase curta e, se houver, uma ação. */
export function Empty({ title, children, mood = 'sono', action }: { title: string; children?: ReactNode; mood?: Mood; action?: ReactNode }) {
  return (
    <div className="empty">
      <Trem mood={mood} />
      <b>{title}</b>
      {children && <p className="mut">{children}</p>}
      {action}
    </div>
  );
}
