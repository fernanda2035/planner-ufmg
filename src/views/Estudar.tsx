import { useEffect, useState } from 'react';
import { ymd } from '../domain/agenda';
import {
  addSession, addTopic, elapsedMin, fmtDur, recentSessions, startTimer, stopTimer, studyStreak, studyTopics, topicCat, topicName, weekStudy,
} from '../domain/estudo';
import { STUDY_CAT, type StudyCat } from '../domain/types';
import { Empty, Ring, Trem } from '../ui';
import Edital from './Edital';
import type { P } from './types';

const CAT_COLOR: Record<StudyCat, string> = { ufmg: 'var(--blue)', conc: 'var(--red)', idioma: 'var(--grn)', fora: 'var(--amb)' };
const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const SUGG: [string, StudyCat][] = [['Inglês', 'idioma'], ['Espanhol', 'idioma'], ['Português', 'conc'], ['Raciocínio lógico', 'conc'], ['Direito Penal', 'conc'], ['Informática forense', 'conc']];
const clock = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, '0')).join(':'); };
const dataBR = (d: string) => d.split('-').reverse().slice(0, 2).join('/');

export default function Estudar({ S, change }: P) {
  const [now, setNow] = useState(Date.now());
  const run = S.est.run;
  useEffect(() => {
    if (!run) return;
    setNow(Date.now());
    const k = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(k);
  }, [run]);
  const today = ymd(new Date(now));
  const topics = studyTopics(S);

  return (
    <section className="stack-lg page-narrow">
      {run ? <Running S={S} change={change} now={now} /> : (
        <div className="card stack">
          <h2 style={{ margin: 0 }}>O que vai estudar agora?</h2>
          {topics.length ? (
            <div className="topic-grid">{topics.map((t) => (
              <button key={t.id} className="topic" style={{ ['--c' as string]: CAT_COLOR[t.cat] }} onClick={() => change((d) => { startTimer(d, t.id, Date.now()); })}>
                <span className="sm topic-cat">{t.code ?? STUDY_CAT[t.cat]}</span><b>{t.n}</b><span className="topic-go" aria-hidden="true">▶</span>
              </button>))}
            </div>) : <p className="sm mut">As matérias do semestre entram aqui sozinhas. Cadastre também o que estuda por fora.</p>}
          <NewTopic S={S} change={change} />
        </div>)}

      <Edital S={S} change={change} today={today} />
      <Week S={S} change={change} today={today} />
      <Manual S={S} change={change} today={today} />
      <Recent S={S} change={change} />
    </section>
  );
}

function Running({ S, change, now }: P & { now: number }) {
  const run = S.est.run!;
  const min = elapsedMin(run, now), long = min > 180;
  const [fix, setFix] = useState('');
  const cat = topicCat(S, run.t);
  return (
    <div className="card run-card" style={{ ['--c' as string]: CAT_COLOR[cat] }}>
      <Trem mood="feliz" size={64} />
      <span className="chip">{STUDY_CAT[cat]}</span>
      <h2 style={{ margin: 0, textAlign: 'center' }}>{topicName(S, run.t)}</h2>
      <div className="run-clock" role="timer" aria-live="off">{clock(now - run.ini)}</div>
      {long && <div className="alert warn" style={{ width: '100%' }}>Ligado há {fmtDur(min)}. Esqueceu ligado?
        <label className="row sm" style={{ marginTop: 8 }}>Salvar só <input type="number" min={1} max={720} value={fix} placeholder="min" style={{ width: 80 }} onChange={(e) => setFix(e.target.value)} />minutos</label></div>}
      <div className="row" style={{ justifyContent: 'center' }}>
        <button className="pri" onClick={() => change((d) => { stopTimer(d, Date.now(), long && +fix > 0 ? +fix : undefined); })}>Parar e salvar</button>
        <button onClick={() => { if (confirm('Descartar este tempo sem salvar?')) change((d) => { delete d.est.run; }); }}>Descartar</button>
      </div>
      <p className="sm mut" style={{ textAlign: 'center' }}>Pode fechar o app: o cronômetro continua contando.</p>
    </div>
  );
}

function NewTopic({ S, change }: P) {
  const [n, setN] = useState(''), [cat, setCat] = useState<StudyCat>('conc');
  const have = new Set(S.est.temas.filter((t) => !t.arq).map((t) => t.n.toLowerCase()));
  const sugg = SUGG.filter(([x]) => !have.has(x.toLowerCase()));
  const add = (name: string, c: StudyCat) => change((d) => { addTopic(d, name, c); });
  return (
    <details className="new-topic">
      <summary>+ Novo assunto</summary>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); if (n.trim()) { add(n, cat); setN(''); } }}>
        <input value={n} maxLength={60} placeholder="Ex.: Direito Constitucional, Francês…" aria-label="Nome do assunto" onChange={(e) => setN(e.target.value)} />
        <div className="row">
          <select value={cat} aria-label="Tipo" onChange={(e) => setCat(e.target.value as StudyCat)}>
            {(['conc', 'idioma', 'fora'] as StudyCat[]).map((c) => <option key={c} value={c}>{STUDY_CAT[c]}</option>)}
          </select>
          <button className="pri" type="submit" disabled={!n.trim()}>Adicionar</button>
        </div>
        {sugg.length > 0 && <div className="row">{sugg.map(([x, c]) => <button key={x} type="button" className="sm chip-btn" onClick={() => add(x, c)}>+ {x}</button>)}</div>}
        {S.est.temas.some((t) => !t.arq) && <div className="stack"><span className="sm mut">Seus assuntos (toque para arquivar):</span>
          <div className="row">{S.est.temas.filter((t) => !t.arq).map((t) => (
            <button key={t.id} type="button" className="sm chip-btn" onClick={() => { if (confirm(`Arquivar “${t.n}”? As horas já estudadas continuam contando.`)) change((d) => { const x = d.est.temas.find((y) => y.id === t.id); if (x) x.arq = true; }); }}>{t.n} ✕</button>))}
          </div></div>}
      </form>
    </details>
  );
}

function Week({ S, change, today }: P & { today: string }) {
  const w = weekStudy(S, today), streak = studyStreak(S, today);
  const max = Math.max(60, ...w.perDay), meta = w.meta || 1;
  if (!S.est.ses.length) return <Empty title="Nenhum estudo registrado ainda" mood="sono">Escolha um assunto acima e aperte ▶. O trenzinho conta suas horas da semana.</Empty>;
  return (
    <div className="card stack">
      <div className="row between"><h2 style={{ margin: 0 }}>Esta semana</h2>{streak > 0 && <span className="chip">🔥 {streak} dia{streak > 1 ? 's' : ''} seguido{streak > 1 ? 's' : ''}</span>}</div>
      <div className="row" style={{ gap: 16, alignItems: 'center' }}>
        <Ring value={w.total / meta} size={92} stroke={10} color={w.total >= meta ? 'var(--grn)' : 'var(--blue)'}><b>{Math.round((w.total / meta) * 100)}%</b></Ring>
        <div><b className="big">{fmtDur(w.total)}</b><div className="sm mut">de {fmtDur(w.meta)} de meta
          <label className="row sm">Meta <input type="number" min={1} max={100} step={1} defaultValue={Math.round(w.meta / 60)} style={{ width: 70 }} aria-label="Meta semanal em horas"
            onBlur={(e) => change((d) => { d.est.meta = Math.max(1, Math.min(100, +e.target.value || 10)) * 60; })} />h por semana</label></div></div>
      </div>
      <div className="study-bars" aria-label="Minutos por dia">
        {w.perDay.map((m, k) => (
          <div key={k} className={'sb' + (w.dates[k] === today ? ' today' : '')} title={`${DIAS[k]}: ${fmtDur(m)}`}>
            <span className="sb-col"><i style={{ height: `${(m / max) * 100}%` }} /></span><span className="sm">{DIAS[k]}</span>
          </div>))}
      </div>
      {w.byTopic.map((b) => (
        <div key={b.t} className="stack" style={{ gap: 4 }}>
          <div className="row between sm"><span><i className="dot" style={{ background: CAT_COLOR[b.cat] }} /> {b.n}</span><b>{fmtDur(b.min)}</b></div>
          <div className="bar"><i style={{ width: `${(b.min / w.byTopic[0].min) * 100}%`, background: CAT_COLOR[b.cat] }} /></div>
        </div>))}
    </div>
  );
}

function Manual({ S, change, today }: P & { today: string }) {
  const topics = studyTopics(S);
  const [t, setT] = useState(''), [dia, setDia] = useState(today), [min, setMin] = useState('');
  if (!topics.length) return null;
  const tt = t || topics[0].id;
  return (
    <details className="card">
      <summary><b>Registrar à mão</b> <span className="sm mut">(estudou sem cronômetro)</span></summary>
      <form className="stack" style={{ marginTop: 12 }} onSubmit={(e) => { e.preventDefault(); change((d) => { addSession(d, tt, dia, +min); }); setMin(''); }}>
        <select value={tt} aria-label="Assunto" onChange={(e) => setT(e.target.value)}>{topics.map((x) => <option key={x.id} value={x.id}>{x.n}</option>)}</select>
        <div className="row">
          <input type="date" value={dia} max={today} aria-label="Dia" onChange={(e) => setDia(e.target.value)} />
          <input type="number" min={1} max={720} value={min} placeholder="minutos" aria-label="Minutos" style={{ width: 110 }} onChange={(e) => setMin(e.target.value)} />
          <button className="pri" type="submit" disabled={!(+min >= 1)}>Salvar</button>
        </div>
      </form>
    </details>
  );
}

function Recent({ S, change }: P) {
  const list = recentSessions(S, 12);
  if (!list.length) return null;
  return (
    <div className="card stack">
      <b>Últimas sessões</b>
      {list.map((s) => (
        <div key={s.id} className="ses-row sm">
          <i className="dot" style={{ background: CAT_COLOR[topicCat(S, s.t)] }} />
          <span className="ses-n">{dataBR(s.dia)} · {topicName(S, s.t)}</span>
          <span className="row" style={{ gap: 0, flexWrap: 'nowrap' }}><b>{fmtDur(s.min)}</b>
            <button className="x" aria-label={`Apagar sessão de ${dataBR(s.dia)}`} onClick={() => { if (confirm('Apagar esta sessão?')) change((d) => { d.est.ses = d.est.ses.filter((x) => x.id !== s.id); }); }}>✕</button></span>
        </div>))}
    </div>
  );
}
