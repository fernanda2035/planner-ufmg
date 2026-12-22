import { useMemo, useState } from 'react';
import { COURSES, isMandatory } from '../domain/curriculum';
import { isApproved } from '../domain/rules';
import { newAttempt } from '../domain/state';
import { STATUS_LABEL } from '../domain/types';
import type { P } from './types';

export default function Curriculo({ S, change }: P) {
  const [sem, setSem] = useState('2027/1');
  const periods = useMemo(() => Array.from({ length: 12 }, (_, k) => Object.values(COURSES).filter((c) => c.periodo === k + 1 && isMandatory(c.grupo))), []);
  return (
    <section>
      <div className="row between"><h2>Obrigatórias por período</h2><label className="row sm">Planejar em <input value={sem} onChange={(e) => setSem(e.target.value)} style={{ width: 90 }} /></label></div>
      {periods.map((list, k) => (
        <div key={k}><h3>{k + 1}º período</h3>
          {list.map((c) => {
            const st = S.at.filter((a) => a.c === c.codigo).map((a) => STATUS_LABEL[a.st]).pop();
            return (<div className="prow" key={c.codigo}><div><b>{c.codigo}</b> {c.nome} <span className="mut sm">· {c.ch}h{c.prereqs.length ? ' · pede ' : ''}</span>
              {c.prereqs.map((p) => <span key={p} className="sm" style={{ color: isApproved(S, p) ? 'var(--grn-t)' : 'var(--red-t)' }}>{p} </span>)}</div>
              <span className="sm">{st ?? <button className="sm" onClick={() => change((d) => { newAttempt(d, c.codigo, sem, 'pl'); })}>Planejar</button>}</span></div>);
          })}</div>))}
    </section>
  );
}
