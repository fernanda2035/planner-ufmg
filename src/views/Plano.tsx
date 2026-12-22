import { COURSES } from '../domain/curriculum';
import { analyse, project } from '../domain/rules';
import { newAttempt } from '../domain/state';
import type { P } from './types';

export default function Plano({ S, change }: P) {
  const { out, left } = project(S);
  const a = analyse(S, '2027/1');
  return (
    <section className="stack">
      <h2>Formatura projetada: {out.length ? out[out.length - 1].sem : '—'}</h2>
      <div className="row card"><label className="row">Meta por semestre <input defaultValue={S.cfg.alvo} style={{ width: 80 }} onBlur={(e) => change((d) => { d.cfg.alvo = +e.target.value || 300; })} />h</label>
        <label className="row">Distância máx. <input defaultValue={S.cfg.span} style={{ width: 60 }} onBlur={(e) => change((d) => { d.cfg.span = +e.target.value || 3; })} /> períodos</label></div>
      {left.length > 0 && <div className="alert">Não couberam: {left.map((c) => c.codigo).join(', ')}.</div>}
      {a.alerts.map(([k, t], n) => <div key={n} className={'alert ' + (k === 'warn' ? 'warn' : '')}>2027/1: {t}</div>)}
      <div className="sems">{out.map((s) => (
        <div className="card" key={s.sem}><h3>{s.sem} <span className="mut sm">{s.items.reduce((t, x) => t + x.ch, 0)}h{s.fixed ? ' · marcado por você' : ''}</span></h3>
          {s.items.map((x) => <div className="sm" key={x.c + s.sem}><b>{x.c}</b> {x.t} · {x.ch}h</div>)}
          {!s.fixed && <button className="sm" onClick={() => change((d) => { s.items.filter((x) => COURSES[x.c]).forEach((x) => newAttempt(d, x.c, s.sem, 'pl')); })}>Marcar como planejado</button>}</div>))}</div>
    </section>
  );
}
