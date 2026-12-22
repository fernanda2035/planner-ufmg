import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { COURSES, GROUPS, isMandatory, unlocks } from '../domain/curriculum';
import { FLOW_LABEL, directUnlocks, flowColumns, flowNode, flowSummary, type FlowNode, type FlowState } from '../domain/fluxo';
import { defaultPlanSem, planSemesters } from '../domain/grade';
import { newAttempt } from '../domain/state';
import { Icon } from '../ui';
import type { P } from './types';

const ST_ICON: Record<FlowState, string> = { ap: '✓', cur: '●', pl: '◷', livre: '', quase: '…', trancada: '🔒' };

/** Currículo como mapa de metrô: períodos como estações, pré-requisitos como linhas. */
export default function Curriculo({ S, change }: P) {
  const [view, setView] = useState<'mapa' | 'lista'>('mapa');
  const [sel, setSel] = useState<string | null>(null);
  const [ficha, setFicha] = useState<string | null>(null);
  const cols = useMemo(() => flowColumns(S), [S]);
  const sum = useMemo(() => flowSummary(S), [S]);
  const open = (code: string) => { setSel(code); setFicha(code); };

  return (
    <section className="stack-lg">
      <div className="card fluxo-sum">
        <div className="fluxo-counts">
          {(['ap', 'cur', 'livre', 'trancada'] as FlowState[]).map((k) => (
            <span key={k} className={'fc fc-' + k}><b>{k === 'livre' ? sum.counts.livre + sum.counts.quase + sum.counts.pl : sum.counts[k]}</b>
              <span className="sm">{k === 'livre' ? 'Liberadas' : k === 'ap' ? 'Aprovadas' : k === 'cur' ? 'Cursando' : 'Trancadas'}</span></span>))}
        </div>
        {sum.blockers.length > 0 && (
          <div className="stack">
            <span className="sm mut">Mais travam o curso (destravam mais disciplinas):</span>
            <div className="row">{sum.blockers.map((n) => (
              <button key={n.c.codigo} className="sm chip-btn" onClick={() => open(n.c.codigo)}><b>{n.c.codigo}</b> · destrava {n.weight}</button>))}</div>
          </div>)}
      </div>

      <div className="seg" role="tablist" aria-label="Forma de ver">
        <button role="tab" aria-selected={view === 'mapa'} className={view === 'mapa' ? 'on' : ''} onClick={() => setView('mapa')}>Mapa</button>
        <button role="tab" aria-selected={view === 'lista'} className={view === 'lista' ? 'on' : ''} onClick={() => setView('lista')}>Lista</button>
      </div>

      {view === 'mapa'
        ? <Mapa cols={cols} sel={sel} onPick={(c) => (sel === c ? setFicha(c) : setSel(c))} onClear={() => setSel(null)} />
        : <Lista cols={cols} onPick={open} />}

      {ficha && <Ficha S={S} change={change} code={ficha} onClose={() => setFicha(null)} onGo={open} />}
    </section>
  );
}

function Node({ n, rel, onPick, refFn }: { n: FlowNode; rel: string; onPick: (c: string) => void; refFn?: (el: HTMLButtonElement | null) => void }) {
  return (
    <button ref={refFn} className={`fn fn-${n.st} ${rel}`} onClick={() => onPick(n.c.codigo)}
      aria-label={`${n.c.codigo} ${n.c.nome}: ${FLOW_LABEL[n.st]}${n.missing.length ? `, falta ${n.missing.join(', ')}` : ''}`}>
      <span className="fn-top"><b>{n.c.codigo}</b><span className="fn-ico" aria-hidden="true">{ST_ICON[n.st]}</span></span>
      <span className="fn-name">{n.c.nome}</span>
    </button>
  );
}

/** Mapa: 12 colunas que deslizam. Tocar destaca a disciplina com o que ela pede e o que destrava. */
function Mapa({ cols, sel, onPick, onClear }: { cols: FlowNode[][]; sel: string | null; onPick: (c: string) => void; onClear: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [lines, setLines] = useState<{ d: string; k: 'pre' | 'pos' }[]>([]);
  const pre = new Set(sel ? COURSES[sel]?.prereqs ?? [] : []);
  const pos = new Set(sel ? directUnlocks(sel) : []);
  const far = sel ? unlocks(sel) : new Set<string>();

  useLayoutEffect(() => {
    const draw = () => {
      const b = box.current, s = sel && refs.current[sel];
      if (!b || !s) { setLines([]); return; }
      const o = b.getBoundingClientRect();
      const at = (el: HTMLElement, side: 'l' | 'r') => { const r = el.getBoundingClientRect(); return [(side === 'l' ? r.left : r.right) - o.left + b.scrollLeft, r.top + r.height / 2 - o.top]; };
      const path = (a: number[], z: number[]) => { const m = (a[0] + z[0]) / 2; return `M${a[0]},${a[1]} C${m},${a[1]} ${m},${z[1]} ${z[0]},${z[1]}`; };
      const out: { d: string; k: 'pre' | 'pos' }[] = [];
      pre.forEach((p) => { const el = refs.current[p]; if (el) out.push({ d: path(at(el, 'r'), at(s, 'l')), k: 'pre' }); });
      pos.forEach((p) => { const el = refs.current[p]; if (el) out.push({ d: path(at(s, 'r'), at(el, 'l')), k: 'pos' }); });
      setLines(out);
    };
    draw();
    addEventListener('resize', draw);
    return () => removeEventListener('resize', draw);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel, cols]);

  useEffect(() => { if (sel) refs.current[sel]?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); }, [sel]);

  const rel = (c: string) => !sel ? '' : c === sel ? 'is-sel' : pre.has(c) ? 'is-pre' : pos.has(c) ? 'is-pos' : far.has(c) ? 'is-far' : 'is-dim';
  return (
    <div className="stack">
      <p className="sm mut">{sel ? <>Tocando de novo em <b>{sel}</b> abre a ficha. <button className="sm" onClick={onClear}>Limpar destaque</button></> : 'Toque numa disciplina para ver o que ela pede e o que destrava. Deslize para os lados.'}</p>
      <div className="fluxo" ref={box}>
        <svg className="fluxo-lines" aria-hidden="true" width={box.current?.scrollWidth ?? 0} height={box.current?.scrollHeight ?? 0}>
          {lines.map((l, i) => <path key={i} d={l.d} className={'fl-' + l.k} />)}
        </svg>
        {cols.map((col, k) => (
          <div className="fluxo-col" key={k}>
            <div className="fluxo-st"><i /><span>{k + 1}º</span></div>
            {col.map((n) => <Node key={n.c.codigo} n={n} rel={rel(n.c.codigo)} onPick={onPick} refFn={(el) => { refs.current[n.c.codigo] = el; }} />)}
          </div>))}
      </div>
      <div className="row sm mut fluxo-key">
        <span><i className="fk fn-ap" />aprovada</span><span><i className="fk fn-cur" />cursando</span><span><i className="fk fn-livre" />liberada</span><span><i className="fk fn-trancada" />trancada</span>
        <span><i className="fk-l fl-pre" />pede</span><span><i className="fk-l fl-pos" />destrava</span>
      </div>
    </div>
  );
}

function Lista({ cols, onPick }: { cols: FlowNode[][]; onPick: (c: string) => void }) {
  return (
    <div className="stack">{cols.map((col, k) => (
      <div key={k} className="card"><h3 style={{ marginTop: 0 }}>{k + 1}º período</h3>
        {col.map((n) => (
          <button key={n.c.codigo} className="lrow" onClick={() => onPick(n.c.codigo)}>
            <span className={'fk fn-' + n.st} aria-hidden="true" />
            <span><b>{n.c.codigo}</b> {n.c.nome}<span className="sm mut" style={{ display: 'block' }}>{FLOW_LABEL[n.st]}{n.missing.length && n.st !== 'ap' ? ` · falta ${n.missing.join(', ')}` : ''}</span></span>
            <Icon name="chevron" size={20} />
          </button>))}
      </div>))}
    </div>
  );
}

/** Ficha da disciplina, em painel que sobe de baixo. */
function Ficha({ S, change, code, onClose, onGo }: P & { code: string; onClose: () => void; onGo: (c: string) => void }) {
  const n = flowNode(S, code);
  const [sem, setSem] = useState(() => defaultPlanSem(S));
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', k); sheet.current?.focus();
    return () => removeEventListener('keydown', k);
  }, [onClose]);
  if (!n) return null;
  const { c } = n, dir = directUnlocks(code), total = unlocks(code).size;
  const line = (p: string) => { const m = flowNode(S, p); return m && (
    <button key={p} className="lrow" onClick={() => onGo(p)}>
      <span className={'fk fn-' + m.st} aria-hidden="true" />
      <span><b>{p}</b> {m.c.nome}<span className="sm mut" style={{ display: 'block' }}>{FLOW_LABEL[m.st]}{!isMandatory(m.c.grupo) ? ' · optativa' : ''}</span></span>
      <Icon name="chevron" size={20} />
    </button>); };
  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="ficha-t" tabIndex={-1} ref={sheet} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-h">
          <div><span className="sm mut">{c.codigo}</span><h2 id="ficha-t">{c.nome}</h2></div>
          <button className="x" aria-label="Fechar" onClick={onClose}>✕</button>
        </div>
        <div className="row">
          <span className={'chip st-' + n.st}>{FLOW_LABEL[n.st]}{n.sem ? ` · ${n.sem}` : ''}</span>
          <span className="chip">{c.ch}h · {c.creditos} créditos</span>
          {c.periodo && <span className="chip">{c.periodo}º período</span>}
          <span className="chip">{GROUPS[c.grupo]?.nome ?? `grupo ${c.grupo}`}</span>
        </div>
        {n.st === 'trancada' && <div className="alert">Falta aprovar: <b>{n.missing.join(', ')}</b>.</div>}
        {n.st === 'quase' && <div className="alert warn">Libera quando você passar em <b>{n.missing.join(', ')}</b> (em curso ou planejada).</div>}

        <div className="stack"><b>Pede ({c.prereqs.length})</b>
          {c.prereqs.length ? c.prereqs.map(line) : <span className="sm mut">Nenhum pré-requisito.</span>}</div>
        <div className="stack"><b>Destrava ({dir.length})</b>
          {dir.length ? dir.map(line) : <span className="sm mut">Nenhuma disciplina depende desta.</span>}
          {total > dir.length && <span className="sm mut">Contando as seguintes, destrava <b>{total}</b> disciplinas no total.</span>}</div>

        {(n.st === 'livre' || n.st === 'quase' || n.st === 'trancada') && (
          <div className="row">
            <label className="row sm">Planejar em <select value={sem} onChange={(e) => setSem(e.target.value)}>{planSemesters(S).map((s) => <option key={s}>{s}</option>)}</select></label>
            <button className="pri" onClick={() => { change((d) => { newAttempt(d, code, sem, 'pl'); }); }}>Planejar</button>
          </div>)}
      </div>
    </div>
  );
}
