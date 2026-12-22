import { useMemo, useState } from 'react';
import WeekBoard, { Key, groupColor, type Blk } from './WeekBoard';
import { planSemesters } from '../domain/grade';
import { currentSem, removeRoutine, routineWeekHours, saveRoutine, validateRoutine, type RoutineDraft } from '../domain/routine';
import { DIAS, analyse, info, routineConflicts, routineSlots, toMin, weekLoad } from '../domain/rules';
import { ROUTINE_LABEL, type RoutineType, type Settings, type State, type Weekday } from '../domain/types';

type P = { S: State; change: (fn: (d: State) => void) => void };

const WEEK: Weekday[] = [1, 2, 3, 4, 5, 6, 0];
const TYPES = Object.keys(ROUTINE_LABEL) as RoutineType[];
export const ROUTINE_COLOR: Record<RoutineType, string> = { trab: '#7c4dff', c99: '#d6336c', est: '#0e9fb0', pes: '#8a6a3b', out: '#64748b' };
/** Cores das fatias do resumo da semana (pelo rótulo que weekLoad devolve). */
const PART_COLOR: Record<string, string> = {
  Sono: '#334155', Aulas: 'var(--blue)', Deslocamento: '#94a3b8', 'Estudo extra': ROUTINE_COLOR.est, 'Suas coisas': ROUTINE_COLOR.pes,
  ...Object.fromEntries(TYPES.map((t) => [ROUTINE_LABEL[t], ROUTINE_COLOR[t]])),
};
const blank = (): RoutineDraft => ({ n: '', t: 'trab', d: [1, 2, 3, 4, 5], i: '08:00', f: '17:00', l: '' });
const fh = (h: number) => h.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + 'h';
const numOr = (v: string, fb: number) => { const n = +v.replace(',', '.'); return v.trim() === '' || Number.isNaN(n) || n < 0 ? fb : n; };
const daysText = (d: Weekday[]) => WEEK.filter((x) => d.includes(x)).map((x) => DIAS[x]).join(', ');

export default function Rotina({ S, change }: P) {
  const [sem, setSem] = useState(() => currentSem(S));
  const sems = useMemo(() => planSemesters(S, [sem]), [S, sem]);
  const A = analyse(S, sem);
  const W = weekLoad(S, sem);
  const rs = routineSlots(S.rot);

  const blocks: Blk[] = [
    ...rs.map((x, k): Blk => ({ key: `r${x.b.id}-${k}`, d: x.d, i: x.i, f: x.f, label: x.b.n, sub: `${x.b.i}–${x.b.f}`, kind: 'soft',
      color: ROUTINE_COLOR[x.b.t], title: `${x.b.n} · ${ROUTINE_LABEL[x.b.t]} · ${x.b.i}–${x.b.f}${x.b.l ? ' · ' + x.b.l : ''}` })),
    ...A.slots.map((x, k): Blk => ({ key: `a${x.a.id}-${k}`, d: x.d, i: x.i, f: x.f, label: x.a.c, sub: x.a.tu, kind: 'full',
      color: groupColor(info(x.a).g), front: rs.some((y) => y.d === x.d && x.i < y.f && y.i < x.f),
      title: `${x.a.c} ${info(x.a).t} · ${x.a.campus ?? ''}` })),
  ];
  const seen = new Set<string>();
  const conflicts = routineConflicts(S.rot, A.slots).filter((c) => { const k = c.a.id + c.b.id + c.d; return !seen.has(k) && !!seen.add(k); });

  return (
    <section className="stack">
      <div className="row between">
        <h2>Rotina com as aulas de <select aria-label="Semestre" value={sem} onChange={(e) => setSem(e.target.value)}>{sems.map((s) => <option key={s}>{s}</option>)}</select></h2>
      </div>
      <div className="grid2">
        <div className="stack">
          <WeekBoard days={WEEK} blocks={blocks} px={0.55} empty={[7 * 60, 23 * 60]} legend={<>
            <Key color="var(--blue)">aula obrigatória</Key><Key color="var(--amb)">aula optativa</Key><Key color="var(--grn)">complementar</Key>
            {TYPES.map((t) => <Key key={t} color={ROUTINE_COLOR[t]} soft>{ROUTINE_LABEL[t].toLowerCase()}</Key>)}</>} />
          {conflicts.map(({ a, b, d }) => <div key={a.id + b.id + d} className="alert warn">{DIAS[d]}: {a.c} cai em cima de “{b.n}” ({b.i}–{b.f}).</div>)}
          <Week168 W={W} hasRoutine={S.rot.length > 0} />
        </div>
        <div className="stack">
          <Editor S={S} change={change} />
          <Params S={S} change={change} />
        </div>
      </div>
    </section>
  );
}

function Week168({ W, hasRoutine }: { W: ReturnType<typeof weekLoad>; hasRoutine: boolean }) {
  const parts = W.parts.filter(([, h]) => h > 0);
  const used = parts.reduce((s, [, h]) => s + h, 0), total = Math.max(168, used);
  return (
    <div className="card stack">
      <div className="row between"><b>As 168h da semana</b>
        <span className="big" style={{ color: W.free < 0 ? 'var(--red-t)' : 'var(--grn-t)' }}>{fh(W.free)} <span className="sm mut">livres</span></span></div>
      <div className="stackbar" role="img" aria-label={parts.map(([l, h]) => `${l} ${fh(h)}`).join(', ') + `, livres ${fh(W.free)}`}>
        {parts.map(([l, h]) => <i key={l} title={`${l}: ${fh(h)}`} style={{ width: `${(h / total) * 100}%`, background: PART_COLOR[l] ?? '#64748b' }} />)}
      </div>
      <div className="kv sm">{parts.map(([l, h]) => (
        <div key={l} className="row between"><span><span className="dot" style={{ background: PART_COLOR[l] ?? '#64748b' }} /> {l}</span><b>{fh(h)}</b></div>))}
        <div className="row between"><span>Livres</span><b style={{ color: W.free < 0 ? 'var(--red-t)' : undefined }}>{fh(W.free)}</b></div></div>
      {W.free < 0 && <div className="alert">A semana passa de 168h em {fh(-W.free)}. Algo precisa sair.</div>}
      {!hasRoutine && <p className="sm mut">Sem rotina cadastrada, o app estima trabalho, suas coisas e estudo extra pelos parâmetros ao lado.</p>}
    </div>
  );
}

function Editor({ S, change }: P) {
  const [b, setB] = useState<RoutineDraft>(blank);
  const [err, setErr] = useState('');
  const set = (x: Partial<RoutineDraft>) => { setB({ ...b, ...x }); setErr(''); };
  const nextDay = /^\d\d:\d\d$/.test(b.i) && /^\d\d:\d\d$/.test(b.f) && toMin(b.f) < toMin(b.i);
  const submit = () => {
    const e = validateRoutine(b); if (e) { setErr(e); return; }
    change((d) => { saveRoutine(d, b); });
    setB(blank());
  };
  return (
    <div className="card stack">
      <b>{b.id ? 'Editar bloco' : 'Novo bloco da rotina'}</b>
      <label className="fld">Nome<input value={b.n} onChange={(e) => set({ n: e.target.value })} placeholder="Trabalho, academia…" /></label>
      <label className="fld">Tipo<select value={b.t} onChange={(e) => set({ t: e.target.value as RoutineType })}>
        {TYPES.map((t) => <option key={t} value={t}>{ROUTINE_LABEL[t]}</option>)}</select></label>
      <div className="fld"><span>Dias</span><div className="days">{WEEK.map((d) => (
        <button key={d} type="button" aria-pressed={b.d.includes(d)} className={b.d.includes(d) ? 'on' : ''}
          onClick={() => set({ d: b.d.includes(d) ? b.d.filter((x) => x !== d) : [...b.d, d] })}>{DIAS[d]}</button>))}</div></div>
      <div className="row">
        <label className="fld">Início<input type="time" value={b.i} onChange={(e) => set({ i: e.target.value })} /></label>
        <label className="fld">Fim<input type="time" value={b.f} onChange={(e) => set({ f: e.target.value })} /></label>
      </div>
      {nextDay && <p className="sm mut">Termina no dia seguinte.</p>}
      <label className="fld">Local (opcional)<input value={b.l ?? ''} onChange={(e) => set({ l: e.target.value })} placeholder="Escritório, casa…" /></label>
      {err && <div className="alert">{err}</div>}
      <div className="row">
        <button className="pri" onClick={submit}>{b.id ? 'Salvar' : 'Adicionar'}</button>
        {b.id && <button onClick={() => { setB(blank()); setErr(''); }}>Cancelar</button>}
      </div>

      {S.rot.length > 0 && <div>
        {S.rot.map((x) => (
          <div key={x.id} className="prow">
            <div><span className="dot" style={{ background: ROUTINE_COLOR[x.t] }} /> <b>{x.n}</b> <span className="mut sm">· {ROUTINE_LABEL[x.t]}</span>
              <div className="sm">{daysText(x.d)} · {x.i}–{x.f}{toMin(x.f) <= toMin(x.i) ? ' (dia seguinte)' : ''} · {fh(routineWeekHours(x))}/semana</div>
              {x.l && <div className="sm mut">{x.l}</div>}</div>
            <span className="row">
              <button className="sm" onClick={() => { setB({ ...x, l: x.l ?? '' }); setErr(''); }}>Editar</button>
              <button className="sm" onClick={() => { if (confirm(`Apagar “${x.n}”?`)) { change((d) => removeRoutine(d, x.id)); if (b.id === x.id) setB(blank()); } }}>Apagar</button>
            </span>
          </div>))}
      </div>}
    </div>
  );
}

function Params({ S, change }: P) {
  const C = S.cfg, noRot = !S.rot.length;
  const field = (k: keyof Settings, label: string, unit: string, fb: number, disabled = false) => (
    <label className="row between sm" key={k + String(C[k])}>{label}
      <span className="row"><input defaultValue={String(C[k]).replace('.', ',')} inputMode="decimal" disabled={disabled} style={{ width: 80 }}
        onBlur={(e) => { const v = numOr(e.target.value, fb); if (v !== C[k]) change((d) => { (d.cfg[k] as number) = v; }); }} />{unit}</span></label>);
  return (
    <div className="card stack">
      <b>Parâmetros</b>
      {field('sono', 'Sono por dia', 'h', 7)}
      {field('estudo', 'Estudo extra por hora de aula', 'h', 1, !noRot)}
      {!noRot && <p className="sm mut">Com rotina cadastrada, o estudo vem dos seus blocos de estudo.</p>}
      {noRot && <>
        {field('trab', 'Trabalho por dia', 'h', 8)}
        {field('dias', 'Dias de trabalho', '/sem', 5)}
        {field('minhas', 'Suas coisas por dia', 'h', 3)}
      </>}
      <b className="sm">Deslocamento (minutos)</b>
      {field('cp', 'Casa ↔ Pampulha', 'min', 35)}
      {field('cc', 'Casa ↔ Centro', 'min', 55)}
      {field('pc', 'Pampulha ↔ Centro', 'min', 40)}
    </div>
  );
}
