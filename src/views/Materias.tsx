import { useState } from 'react';
import { GROUPS } from '../domain/curriculum';
import { absenceLimit } from '../domain/inicio';
import { allSemesters, finalGrade, gradeStat, info, nsg } from '../domain/rules';
import { STATUS_LABEL, type Attempt, type Status } from '../domain/types';
import { fx, num } from '../ui';
import type { P } from './types';

export default function Materias({ S, change }: P) {
  const sems = allSemesters(S);
  const [sem, setSem] = useState(() => S.at.find((a) => a.st === 'cur')?.sem ?? sems[sems.length - 1] ?? '2027/1');
  const items = S.at.filter((a) => a.sem === sem);
  return (
    <>
      <div className="row between"><h2>Matérias de <select aria-label="Semestre" value={sem} onChange={(e) => setSem(e.target.value)}>{sems.map((s) => <option key={s}>{s}</option>)}</select></h2>
        <span className="chip">NSG <b>{fx(nsg(S, sem))}</b></span></div>
      <div className="sems">{items.map((a) => <MateriaCard key={a.id} a={a} change={change} />)}</div>
      {!items.length && <p className="mut">Nada neste semestre.</p>}
    </>
  );
}

function MateriaCard({ a, change }: { a: Attempt; change: P['change'] }) {
  const i = info(a), g = gradeStat(a), f = finalGrade(a);
  const upd = (fn: (x: Attempt) => void) => change((d) => { const x = d.at.find((y) => y.id === a.id); if (x) fn(x); });
  const lim = absenceLimit(a);
  return (
    <div className="card stack">
      <div><b>{a.c}</b> {i.t}
        <div className="row"><span className="chip">{i.ch}h</span><span className="chip">{i.fora ? 'Fora do currículo' : GROUPS[i.g]?.nome}</span>
          <select aria-label={`Situação de ${a.c}`} value={a.st} onChange={(e) => upd((x) => { x.st = e.target.value as Status; })}>{Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div></div>
      <div><b className="sm">Presença</b>
        <div className="row"><button className="sm" aria-label="Uma falta a menos" onClick={() => upd((x) => { x.falt = Math.max(0, x.falt - 1); })}>−</button><span><b>{a.falt}</b> faltas de {lim}</span><button className="sm" aria-label="Uma falta a mais" onClick={() => upd((x) => { x.falt += 1; })}>+</button></div></div>
      <div><b className="sm">Parciais</b>
        {a.av.map((x, k) => (
          <div className="av" key={k}>
            <input aria-label="Nome da avaliação" defaultValue={x.nm} onBlur={(e) => upd((y) => { y.av[k].nm = e.target.value; })} />
            <input aria-label={`Valor de ${x.nm}`} defaultValue={x.v} placeholder="valor" inputMode="decimal" onBlur={(e) => upd((y) => { y.av[k].v = num(e.target.value); })} />
            <input aria-label={`Nota de ${x.nm}`} defaultValue={x.n} placeholder="nota" inputMode="decimal" onBlur={(e) => upd((y) => { y.av[k].n = num(e.target.value); })} />
            <button className="x" aria-label={`Tirar ${x.nm}`} onClick={() => upd((y) => { y.av.splice(k, 1); })}>✕</button>
            <div className="av-when">
              <label className="sm mut">Data <input type="date" aria-label={`Data de ${x.nm}`} value={x.d ?? ''} onChange={(e) => upd((y) => { if (e.target.value) y.av[k].d = e.target.value; else { delete y.av[k].d; delete y.av[k].hr; } })} /></label>
              {x.d && <label className="sm mut">Hora <input type="time" aria-label={`Hora de ${x.nm}`} value={x.hr ?? ''} onChange={(e) => upd((y) => { if (e.target.value) y.av[k].hr = e.target.value; else delete y.av[k].hr; })} /></label>}
            </div>
          </div>))}
        <button className="sm" onClick={() => upd((x) => { x.av.push({ nm: `Prova ${x.av.length + 1}`, v: '', n: '' }); })}>+ avaliação</button>
        {g.pct != null && <p className="sm">Na escala de 100: <b style={{ color: g.pct >= 60 ? 'var(--grn-t)' : 'var(--red-t)' }}>{fx(g.pct, 1)}</b>{g.mode === 'pontos' && g.D !== 100 ? ` (avaliações somam ${g.D} pts; convertido para 100)` : ''}</p>}
      </div>
      <label className="row sm">Nota final <input defaultValue={a.nota} placeholder={f != null ? String(f) : ''} inputMode="decimal" style={{ width: 80 }} onBlur={(e) => upd((x) => { x.nota = num(e.target.value); })} /></label>
      <div><b className="sm">Checklist</b>
        {a.it.map((x, k) => <label key={k} className="row sm"><input type="checkbox" checked={x.ok} onChange={(e) => upd((y) => { y.it[k].ok = e.target.checked; })} /><span className={x.ok ? 'done' : ''}>{x.t}</span>{x.d && <span className="mut">{x.d.split('-').reverse().join('/')}</span>}</label>)}
        <form className="row" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); const t = String(fd.get('t') || '').trim(); if (!t) return; upd((x) => { x.it.push({ t, d: String(fd.get('d') || ''), ok: false }); }); e.currentTarget.reset(); }}>
          <input name="t" aria-label="Nova tarefa" placeholder="Lista 3, VPL 5…" /><input name="d" type="date" aria-label="Data da tarefa" /><button className="sm" aria-label="Adicionar tarefa">+</button></form></div>
    </div>
  );
}
