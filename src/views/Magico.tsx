import { useEffect, useMemo, useRef, useState } from 'react';
import { COURSES } from '../domain/curriculum';
import { searchOffers } from '../domain/grade';
import { applyMagic, magicGrades, type MagicFocus, type MagicResult } from '../domain/magico';
import type { Offer } from '../domain/parsers/oferta';
import { DIAS, semItems } from '../domain/rules';
import type { P } from './types';

const fmtMin = (m: number) => (m <= 0 ? 'sem janelas' : m < 60 ? `${m} min de janela` : `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''} de janela`);
const hours = (o: Offer) => o.h.map((x) => `${DIAS[x.d]} ${x.i}–${x.f}`).join(' · ');

/** Painel do modo mágico: escolhe carga e prioridades, mostra as 3 melhores grades. */
export default function Magico({ S, change, sem, offers, onClose }: P & { sem: string; offers: Offer[]; onClose: () => void }) {
  const limit = S.cfg.coord ? Math.max(S.cfg.max, 420) : 420;
  const [alvo, setAlvo] = useState(() => Math.min(S.cfg.alvo || 300, limit));
  const [foco, setFoco] = useState<MagicFocus>('dias');
  const [rotina, setRotina] = useState(true);
  const [manter, setManter] = useState(true);
  const [must, setMust] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<MagicResult | null>(null);
  const sheet = useRef<HTMLDivElement>(null);

  const planned = semItems(S, sem);
  const rotN = S.rot.filter((r) => r.t !== 'est').length;
  const sugg = useMemo(() => [...new Set(searchOffers(S, offers, sem, { q: '', curriculo: true, pendentes: true, noite: false })
    .filter((o) => !planned.some((a) => a.c === o.c)).map((o) => o.c))].slice(0, 16), [S, offers, sem, planned]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', k); sheet.current?.focus();
    return () => removeEventListener('keydown', k);
  }, [onClose]);
  useEffect(() => setRes(null), [alvo, foco, rotina, manter, must]);

  const run = () => {
    setBusy(true); setRes(null);
    setTimeout(() => { setRes(magicGrades(S, sem, offers, { alvo, must, rotina, manter, foco })); setBusy(false); }, 30);
  };

  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="mag-t" tabIndex={-1} ref={sheet} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-h">
          <div><span className="sm mut">Grade de {sem}</span><h2 id="mag-t">✨ Modo mágico</h2></div>
          <button className="x" aria-label="Fechar" onClick={onClose}>✕</button>
        </div>
        <p className="sm mut">Monto as melhores grades com as turmas do mapa: sem choque, com pré-requisitos, respeitando sua rotina e o tempo entre campi.</p>

        <label className="row">Carga de até
          <input type="number" min={60} max={limit} step={15} value={alvo} style={{ width: 90 }} onChange={(e) => setAlvo(Math.max(0, Math.min(limit, +e.target.value || 0)))} />h
          <span className="sm mut">(180 a {limit}h)</span></label>

        <div className="stack"><b>O que importa mais?</b>
          <div className="seg" role="radiogroup" aria-label="Prioridade">
            <button role="radio" aria-checked={foco === 'dias'} className={foco === 'dias' ? 'on' : ''} onClick={() => setFoco('dias')}>Menos dias</button>
            <button role="radio" aria-checked={foco === 'avanco'} className={foco === 'avanco' ? 'on' : ''} onClick={() => setFoco('avanco')}>Avançar no curso</button>
          </div></div>

        <div className="stack">
          <label className="row"><input type="checkbox" checked={rotina} onChange={(e) => setRotina(e.target.checked)} />Respeitar minha rotina {rotN ? <span className="sm mut">({rotN} bloco{rotN > 1 ? 's' : ''}: trabalho, turno 99…)</span> : <span className="sm mut">(rotina vazia)</span>}</label>
          <label className="row"><input type="checkbox" checked={manter} onChange={(e) => setManter(e.target.checked)} />Manter o que já está na grade {planned.length ? <span className="sm mut">({planned.map((a) => a.c).join(', ')})</span> : null}</label>
        </div>

        {sugg.length > 0 && <div className="stack"><b>Não pode faltar</b><span className="sm mut">Toque para marcar. Sugestões: obrigatórias liberadas e optativas ★.</span>
          <div className="row">{sugg.map((c) => {
            const on = must.includes(c);
            return <button key={c} className={'sm chip-btn' + (on ? ' pri' : '')} aria-pressed={on} title={COURSES[c]?.nome}
              onClick={() => setMust(on ? must.filter((x) => x !== c) : [...must, c])}>{on ? '✓ ' : ''}{c}</button>;
          })}</div></div>}

        <button className="pri" onClick={run} disabled={busy || !offers.length}>{busy ? 'Calculando…' : 'Montar grades'}</button>

        {res && <div className="stack" aria-live="polite">
          {res.skipped.map((s) => <div key={s.c} className="alert warn"><b>{s.c}</b> ficou de fora: {s.why}.</div>)}
          {!res.options.length && <div className="alert">Não achei grade que caiba. Tente aumentar a carga, desmarcar "não pode faltar" ou não respeitar a rotina.</div>}
          {res.options.map((o, k) => (
            <div key={k} className="card stack magic-opt">
              <div className="row between"><b>Opção {k + 1}</b><span className="chip">{o.ch}h · {o.picks.length + (manter ? planned.length : planned.filter((a) => a.st === 'cur').length)} disciplinas</span></div>
              <div className="magic-days" aria-label={`Aulas em ${o.dayList.map((d) => DIAS[d]).join(', ')}`}>
                {[1, 2, 3, 4, 5, 6].map((d) => <span key={d} className={o.dayList.includes(d) ? 'on' : ''}>{DIAS[d]}</span>)}
              </div>
              <span className="sm mut">{o.days} dia{o.days > 1 ? 's' : ''} no campus · {fmtMin(o.gaps)}{o.travel ? ` · ${o.travel} min entre campi` : ''}{o.ch < 180 ? ' · abaixo de 180h' : ''}</span>
              {o.picks.map((p) => <div key={p.c} className="sm"><b>{p.c}</b> {COURSES[p.c]?.nome ?? p.t} <span className="mut">· turma {p.tu} · {hours(p)}</span></div>)}
              <button className="pri" onClick={() => {
                const out = manter ? [] : planned.filter((a) => a.st === 'pl' && !o.picks.some((p) => p.c === a.c)).map((a) => a.c);
                if (out.length && !confirm(`Tirar ${out.join(', ')} da grade de ${sem}?`)) return;
                change((d) => applyMagic(d, sem, o, manter)); onClose();
              }}>Usar esta grade</button>
            </div>))}
          {res.parcial && <p className="sm mut">Olhei as {res.considered} disciplinas mais importantes e parei no limite de combinações, para não travar o celular.</p>}
        </div>}
      </div>
    </div>
  );
}
