import { useEffect, useRef, useState } from 'react';
import {
  EDITAL, addQuestions, discStats, dueReviews, editalSummary, edId, markReviewed, markStudied, nextReview,
  suggestNext, topicKey, unmarkStudied, type DiscStat, type Suggestion,
} from '../domain/edital';
import { startTimer } from '../domain/estudo';
import { Icon } from '../ui';
import type { P } from './types';

const pct = (x: number) => `${Math.round(x * 100)}%`;
const dataBR = (d: string) => d.split('-').reverse().join('/');
const ICON: Record<Suggestion['kind'], string> = { prova: '📝', revisao: '🔁', edital: '🎯' };

/** "O que estudar agora": até 3 sugestões, cada uma liga o cronômetro com um toque. */
export function Agora({ S, change, today, compact }: P & { today: string; compact?: boolean }) {
  const list = suggestNext(S, today, compact ? 1 : 3);
  if (!list.length) return null;
  return (
    <ul className="agora">{list.map((s) => (
      <li key={s.t}>
        <span className="prz-ico" aria-hidden="true">{ICON[s.kind]}</span>
        <span className="stack" style={{ gap: 0, minWidth: 0 }}><b className="ell">{s.label}</b><span className="sm mut">{s.why}</span></span>
        <button className="pri sm" aria-label={`Estudar ${s.label}`} onClick={() => change((d) => { startTimer(d, s.t, Date.now()); location.hash = 'estudar'; })}>▶ Estudar</button>
      </li>))}
    </ul>
  );
}

/** Edital verticalizado, revisões de hoje e questões. Vai na aba Estudar. */
export default function Edital({ S, change, today }: P & { today: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const st = discStats(S, today), sum = editalSummary(S, today), rev = dueReviews(S, today);
  const cur = st.find((x) => x.d.id === open);
  return (
    <>
      <div className="card stack">
        <h2 style={{ margin: 0 }}>O que estudar agora</h2>
        <Agora S={S} change={change} today={today} />
      </div>

      {rev.length > 0 && (
        <div className="card stack">
          <h2 style={{ margin: 0 }}>Revisões de hoje <span className="chip">{rev.length}</span></h2>
          <p className="sm mut" style={{ margin: 0 }}>Revise 1, 7 e 30 dias depois de estudar. É só um lembrete: marque quando fizer.</p>
          <ul className="prazos">{rev.slice(0, 8).map((r) => (
            <li key={r.key}>
              <span className="prz-ico" aria-hidden="true">🔁</span>
              <span className="stack" style={{ gap: 0, minWidth: 0 }}><b>{r.topic}</b><span className="sm mut">{r.disc} · {r.n + 1}ª revisão{r.late > 0 ? ` · atrasada ${r.late} dia${r.late > 1 ? 's' : ''}` : ''}</span></span>
              <button className="sm" onClick={() => change((d) => { markReviewed(d, r.key, today); })}>Feita</button>
            </li>))}
          </ul>
          {rev.length > 8 && <p className="sm mut" style={{ margin: 0 }}>E mais {rev.length - 8}.</p>}
        </div>)}

      <div className="card stack">
        <div className="sec-h"><h2 style={{ margin: 0 }}>Edital: Perito PCMG</h2><span className="sm mut">Área II</span></div>
        <div className="ed-sum">
          <span><b>{pct(sum.weighted)}</b><span className="sm mut">da prova coberta</span></span>
          <span><b>{sum.done}/{sum.total}</b><span className="sm mut">tópicos vistos</span></span>
          <span><b>{sum.acc == null ? '—' : pct(sum.acc)}</b><span className="sm mut">{sum.f ? `acerto em ${sum.f} questões` : 'sem questões ainda'}</span></span>
        </div>
        <div>{st.map((x) => <DiscRow key={x.d.id} x={x} onOpen={() => setOpen(x.d.id)} />)}</div>
        <p className="sm mut" style={{ margin: 0 }}>
          Base: <a href={EDITAL.fonte} target="_blank" rel="noreferrer">{EDITAL.edital}</a>. {EDITAL.aviso}
        </p>
      </div>
      {cur && <DiscSheet S={S} change={change} x={cur} today={today} onClose={() => setOpen(null)} />}
    </>
  );
}

function DiscRow({ x, onOpen }: { x: DiscStat; onOpen: () => void }) {
  return (
    <button className="lrow ed-row" onClick={onOpen}>
      <span className="ed-q" title="questões na prova">{x.d.q}</span>
      <span className="stack" style={{ gap: 4, minWidth: 0 }}>
        <b className="ell">{x.d.n}</b>
        <span className="progress" aria-hidden="true"><i style={{ width: pct(x.pct), background: x.pct >= 1 ? 'var(--grn)' : undefined }} /></span>
        <span className="sm mut">{x.done}/{x.total} tópicos{x.acc != null ? ` · ${pct(x.acc)} de acerto` : ''}</span>
      </span>
      <Icon name="chevron" size={20} />
    </button>
  );
}

function DiscSheet({ S, change, x, today, onClose }: P & { x: DiscStat; today: string; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [f, setF] = useState(''), [c, setC] = useState('');
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', k); ref.current?.focus();
    return () => removeEventListener('keydown', k);
  }, [onClose]);
  const ok = +f >= 1 && +c >= 0 && c !== '' && +c <= +f;
  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="ed-t" tabIndex={-1} ref={ref} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-h">
          <div><span className="sm mut">{x.d.mod} · {x.d.q} questões</span><h2 id="ed-t">{x.d.n}</h2></div>
          <button className="x" aria-label="Fechar" onClick={onClose}>✕</button>
        </div>
        <button className="pri" onClick={() => change((d) => { startTimer(d, edId(x.d.id), Date.now()); location.hash = 'estudar'; })}>▶ Estudar agora</button>

        <div className="stack" style={{ gap: 0 }}>
          <h3 style={{ margin: '0 0 4px' }}>Tópicos</h3>
          {x.d.t.map((t, k) => {
            const key = topicKey(x.d.id, k), p = S.est.ed[key], nx = p && nextReview(p);
            return (
              <label key={key} className="ed-top">
                <input type="checkbox" checked={!!p} onChange={(e) => change((d) => { if (e.target.checked) markStudied(d, key, today); else unmarkStudied(d, key); })} />
                <span className="stack" style={{ gap: 0 }}>
                  <span>{t}</span>
                  {p && <span className="sm mut">Visto em {dataBR(p.d)}{nx ? ` · revisar em ${dataBR(nx)}` : ' · revisões feitas ✓'}</span>}
                </span>
              </label>);
          })}
        </div>

        <form className="stack" onSubmit={(e) => { e.preventDefault(); if (ok) { change((d) => { addQuestions(d, x.d.id, today, +f, +c); }); setF(''); setC(''); } }}>
          <h3 style={{ margin: 0 }}>Questões de hoje</h3>
          <div className="row">
            <label className="stack sm" style={{ gap: 4 }}>Feitas<input type="number" inputMode="numeric" min={1} max={1000} value={f} style={{ width: 96 }} onChange={(e) => setF(e.target.value)} /></label>
            <label className="stack sm" style={{ gap: 4 }}>Certas<input type="number" inputMode="numeric" min={0} max={+f || 1000} value={c} style={{ width: 96 }} onChange={(e) => setC(e.target.value)} /></label>
            <button className="pri" style={{ alignSelf: 'flex-end' }} disabled={!ok}>Salvar</button>
          </div>
          {x.f > 0 && <p className="sm mut" style={{ margin: 0 }}>Até agora: {x.c} de {x.f} certas ({pct(x.c / x.f)}).</p>}
        </form>
      </div>
    </div>
  );
}
