import { useState } from 'react';
import {
  DATE_LABEL, allDates, dueSoon, evolution, newConcurso, passedCut, removeConcurso, safeUrl, todayYmd, totalScore, validateConcurso, type EvoSeries,
} from '../domain/concursos';
import { CONCURSO_STATUS, type Concurso, type ConcursoDateKey, type ConcursoStatus, type State } from '../domain/types';

type P = { S: State; change: (fn: (d: State) => void) => void };

const UFS = ['', 'AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO', 'Nacional'];
const DISCS = ['Informática', 'Português', 'Direito Penal', 'Direito Processual Penal', 'Direito Constitucional', 'Raciocínio Lógico', 'Criminalística', 'Medicina Legal', 'Legislação'];
const SERIES = ['#0a5cff', '#e6261f', '#00a05a', '#b7791f', '#7c4dff', '#d6336c', '#0e9fb0', '#334155'];
const br = (ymd: string) => ymd.split('-').reverse().join('/');
const num = (v: string): number | '' => { const n = +v.replace(',', '.'); return v.trim() === '' || Number.isNaN(n) ? '' : n; };
const fx = (v: number | null) => (v == null ? '—' : v.toLocaleString('pt-BR', { maximumFractionDigits: 2 }));
const when = (d: number) => (d === 0 ? 'hoje' : d === 1 ? 'amanhã' : d < 0 ? `há ${-d} dias` : `em ${d} dias`);

export default function Concursos({ S, change }: P) {
  const today = todayYmd();
  const [open, setOpen] = useState<string | null>(null);
  const soon = dueSoon(S, today);
  const list = [...S.conc].sort((a, b) => Number(b.alvo) - Number(a.alvo) || (a.prova || '9').localeCompare(b.prova || '9'));
  return (
    <section className="stack">
      <div className="row between"><h2>Concursos</h2>
        <button className="pri" onClick={() => { let id = ''; change((d) => { id = newConcurso(d).id; }); setOpen(id); }}>Novo concurso</button></div>

      <div className={'card stack' + (soon.length ? ' due' : '')}>
        <b>Vence nos próximos 7 dias</b>
        {soon.length ? soon.map((x) => (
          <div key={x.c.id + x.k} className="row between">
            <span><b>{x.label}</b> · {x.c.org || x.c.cargo || 'Concurso'}</span>
            <span className="chip" style={{ color: x.days <= 2 ? 'var(--red-t)' : undefined }}>{br(x.date)} · {when(x.days)}</span>
          </div>)) : <p className="sm mut">Nada vencendo esta semana.</p>}
      </div>

      <div className="grid2">
        <div className="stack">
          {!list.length && <p className="mut">Cadastre os concursos que você acompanha: os alvos e as treineiras.</p>}
          {list.map((c) => <ConcursoCard key={c.id} c={c} today={today} open={open === c.id} toggle={() => setOpen(open === c.id ? null : c.id)} change={change} />)}
        </div>
        <div className="stack">
          <Evolution series={evolution(S)} />
          <UpcomingAll S={S} today={today} />
        </div>
      </div>
    </section>
  );
}

function UpcomingAll({ S, today }: { S: State; today: string }) {
  const next = allDates(S, today).filter((x) => x.days > 7).slice(0, 8);
  if (!next.length) return null;
  return (
    <div className="card stack"><b>Depois disso</b>
      {next.map((x) => <div key={x.c.id + x.k} className="row between sm"><span>{x.label} · {x.c.org || x.c.cargo}</span><span className="mut">{br(x.date)}</span></div>)}
    </div>
  );
}

function ConcursoCard({ c, today, open, toggle, change }: { c: Concurso; today: string; open: boolean; toggle: () => void; change: P['change'] }) {
  const upd = (fn: (x: Concurso) => void) => change((d) => { const x = d.conc.find((y) => y.id === c.id); if (x) fn(x); });
  const link = safeUrl(c.edital), tot = totalScore(c), ok = passedCut(c), errs = validateConcurso(c);
  const next = (Object.keys(DATE_LABEL) as ConcursoDateKey[]).filter((k) => c[k] && c[k]! >= today).sort((a, b) => c[a]!.localeCompare(c[b]!))[0];
  const title = [c.org, c.cargo].filter(Boolean).join(' · ') || 'Novo concurso';
  const txt = (k: 'org' | 'cargo' | 'area' | 'banca' | 'edital', label: string, ph = '') => (
    <label className="fld">{label}<input defaultValue={c[k]} placeholder={ph} inputMode={k === 'edital' ? 'url' : undefined} onBlur={(e) => upd((x) => { x[k] = e.target.value.trim(); })} /></label>);
  return (
    <div className="card stack">
      <div className="row between">
        <button className="link-btn" aria-expanded={open} onClick={toggle}><b>{title}</b></button>
        <span className="row">
          <span className={'chip ' + (c.alvo ? 'chip-alvo' : '')}>{c.alvo ? 'Alvo' : 'Treino'}</span>
          <span className="chip">{CONCURSO_STATUS[c.st]}</span>
        </span>
      </div>
      <div className="sm mut">{[c.area, c.banca, c.uf, c.nivel].filter(Boolean).join(' · ')}
        {next && <> · {DATE_LABEL[next]} {br(c[next]!)}</>}
        {link && <> · <a href={link} target="_blank" rel="noopener noreferrer">edital</a></>}</div>
      {tot != null && <div className="sm">Total <b>{fx(tot)}</b>{c.corte !== '' && <> · corte {fx(+c.corte)} · <b style={{ color: ok ? 'var(--grn-t)' : 'var(--red-t)' }}>{ok ? 'acima do corte' : 'abaixo do corte'}</b></>}{c.pos !== '' && <> · {c.pos}º lugar</>}</div>}

      {open && <div className="stack">
        <div className="form2">
          {txt('org', 'Órgão', 'Polícia Civil, Polícia Federal…')}
          {txt('cargo', 'Cargo', 'Perito Criminal')}
          {txt('area', 'Área', 'Informática')}
          {txt('banca', 'Banca')}
          <label className="fld">UF<select value={c.uf} onChange={(e) => upd((x) => { x.uf = e.target.value; })}>{UFS.map((u) => <option key={u} value={u}>{u || '—'}</option>)}</select></label>
          <label className="fld">Nível<select value={c.nivel} onChange={(e) => upd((x) => { x.nivel = e.target.value; })}>{['Superior', 'Médio', 'Técnico'].map((u) => <option key={u}>{u}</option>)}</select></label>
          <label className="fld">Status<select value={c.st} onChange={(e) => upd((x) => { x.st = e.target.value as ConcursoStatus; })}>
            {Object.entries(CONCURSO_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <fieldset className="fld"><legend>Objetivo</legend><div className="row">
            <label className="row sm"><input type="radio" name={'alvo' + c.id} checked={c.alvo} onChange={() => upd((x) => { x.alvo = true; })} />Alvo</label>
            <label className="row sm"><input type="radio" name={'alvo' + c.id} checked={!c.alvo} onChange={() => upd((x) => { x.alvo = false; })} />Treino (treineira)</label></div></fieldset>
        </div>
        {txt('edital', 'Link do edital', 'https://…')}

        <b className="sm">Datas</b>
        <div className="form2">{(Object.keys(DATE_LABEL) as ConcursoDateKey[]).map((k) => (
          <label key={k} className="fld">{DATE_LABEL[k]}<input type="date" value={c[k] ?? ''} onChange={(e) => upd((x) => { if (e.target.value) x[k] = e.target.value; else delete x[k]; })} /></label>))}</div>

        <b className="sm">Resultado</b>
        <datalist id="discs">{DISCS.map((d) => <option key={d} value={d} />)}</datalist>
        {c.notas.map((n, k) => (
          <div key={k} className="score">
            <input aria-label="Disciplina" list="discs" defaultValue={n.disc} placeholder="Disciplina" onBlur={(e) => upd((x) => { x.notas[k].disc = e.target.value.trim(); })} />
            <input aria-label={`Nota em ${n.disc || 'disciplina'}`} defaultValue={n.n} placeholder="nota" inputMode="decimal" onBlur={(e) => upd((x) => { x.notas[k].n = num(e.target.value); })} />
            <input aria-label={`Nota máxima em ${n.disc || 'disciplina'}`} defaultValue={n.max} placeholder="máx." inputMode="decimal" onBlur={(e) => upd((x) => { x.notas[k].max = num(e.target.value); })} />
            <button className="x" aria-label={`Tirar ${n.disc || 'disciplina'}`} onClick={() => upd((x) => { x.notas.splice(k, 1); })}>✕</button>
          </div>))}
        <button className="sm" onClick={() => upd((x) => { x.notas.push({ disc: '', n: '', max: '' }); })}>+ disciplina</button>
        <div className="row">
          <label className="fld">Nota total<input defaultValue={c.total} placeholder={tot != null && c.total === '' ? fx(tot) : 'soma'} inputMode="decimal" style={{ width: 110 }} onBlur={(e) => upd((x) => { x.total = num(e.target.value); })} /></label>
          <label className="fld">Nota de corte<input defaultValue={c.corte} inputMode="decimal" style={{ width: 110 }} onBlur={(e) => upd((x) => { x.corte = num(e.target.value); })} /></label>
          <label className="fld">Posição<input defaultValue={c.pos} inputMode="numeric" style={{ width: 90 }} onBlur={(e) => upd((x) => { x.pos = num(e.target.value); })} /></label>
        </div>
        <p className="sm mut">Em branco, a nota total é a soma das disciplinas. A máxima em branco vale 100 no gráfico.</p>
        {errs.map((e) => <div key={e} className="alert warn">{e}</div>)}
        <div className="row between">
          <button onClick={toggle}>Fechar</button>
          <button onClick={() => { if (confirm(`Apagar “${title}”?`)) change((d) => removeConcurso(d, c.id)); }}>Apagar</button>
        </div>
      </div>}
    </div>
  );
}

/** Gráfico de linhas em SVG puro: % da nota máxima por disciplina, prova a prova. */
function Evolution({ series }: { series: EvoSeries[] }) {
  const dates = [...new Set(series.flatMap((s) => s.points.map((p) => p.date)))].sort();
  if (!dates.length) return <div className="card stack"><b>Evolução por disciplina</b><p className="sm mut">Preencha a data da prova e as notas por disciplina para ver a evolução.</p></div>;
  const W = 600, H = 240, L = 40, R = 16, T = 12, B = 40;
  const x = (d: string) => (dates.length === 1 ? (L + W - R) / 2 : L + (dates.indexOf(d) / (dates.length - 1)) * (W - L - R));
  const y = (v: number) => T + (1 - Math.min(100, Math.max(0, v)) / 100) * (H - T - B);
  const desc = series.map((s) => `${s.disc}: ${s.points.map((p) => `${p.pct}% (${p.label})`).join(', ')}`).join('; ');
  return (
    <div className="card stack">
      <b>Evolução por disciplina</b>
      <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={`Evolução em % da nota máxima. ${desc}`}>
        {[0, 25, 50, 75, 100].map((v) => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="grid" /><text x={L - 6} y={y(v) + 4} textAnchor="end">{v}%</text></g>)}
        {dates.map((d, i) => <text key={d} x={x(d)} y={H - B + 18} textAnchor={dates.length === 1 ? 'middle' : i === 0 ? 'start' : i === dates.length - 1 ? 'end' : 'middle'}>{br(d).slice(0, 5)}/{d.slice(2, 4)}</text>)}
        {series.map((s, k) => (
          <g key={s.disc} stroke={SERIES[k % SERIES.length]} fill={SERIES[k % SERIES.length]}>
            {s.points.length > 1 && <polyline fill="none" strokeWidth={2.5} points={s.points.map((p) => `${x(p.date)},${y(p.pct)}`).join(' ')} />}
            {s.points.map((p, j) => <circle key={j} cx={x(p.date)} cy={y(p.pct)} r={4.5}><title>{`${s.disc} · ${p.label}: ${p.pct}%`}</title></circle>)}
          </g>))}
      </svg>
      <div className="row sm">{series.map((s, k) => <span key={s.disc}><span className="dot" style={{ background: SERIES[k % SERIES.length] }} /> {s.disc}</span>)}</div>
      <details className="sm"><summary>Ver os números</summary>
        <table className="tbl"><thead><tr><th>Disciplina</th>{dates.map((d) => <th key={d}>{br(d)}</th>)}</tr></thead>
          <tbody>{series.map((s) => <tr key={s.disc}><th>{s.disc}</th>{dates.map((d) => { const p = s.points.find((q) => q.date === d); return <td key={d}>{p ? `${p.pct}%` : '—'}</td>; })}</tr>)}</tbody></table>
      </details>
    </div>
  );
}
