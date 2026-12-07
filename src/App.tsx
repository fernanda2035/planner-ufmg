import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { GROUPS, OPTIONAL_GROUPS, COURSES, isMandatory } from './domain/curriculum';
import {
  allSemesters, analyse, finalGrade, gradeStat, info, integration, isApproved, livesUsed, nsg, nsgOverall, project, semItems,
} from './domain/rules';
import { applyHistory, newAttempt, normalize } from './domain/state';
import { STATUS_LABEL, emptyState, type Attempt, type State, type Status } from './domain/types';
import { buildIcs, semestersWithDates } from './domain/ics';
import { calendarUrl, loadLocal, loadRemote, rotateToken, saveLocal, saveRemote, supabase } from './storage';

type Tab = 'painel' | 'materias' | 'curriculo' | 'plano' | 'calendario';
const TABS: [Tab, string][] = [['painel', 'Painel'], ['materias', 'Matérias'], ['curriculo', 'Currículo'], ['plano', 'Plano até formar'], ['calendario', 'Calendário']];
const fx = (v: number | null | undefined, d = 2) => (v == null ? '—' : v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }));
const num = (v: string): number | '' => { const n = +v.replace(',', '.'); return v.trim() === '' || Number.isNaN(n) ? '' : n; };

export default function App() {
  const [S, setS] = useState<State>(() => loadLocal() ?? emptyState());
  const [tab, setTab] = useState<Tab>(() => (location.hash.slice(1) as Tab) || 'painel');
  const [session, setSession] = useState<Session | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [sync, setSync] = useState(supabase ? 'Entre para sincronizar' : 'Salvando neste aparelho');
  const timer = useRef<number>();

  // login e carga da conta
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!session) return;
    loadRemote(session).then(({ state, token }) => {
      setToken(token);
      if (state && state.upd > S.upd) { setS(state); saveLocal(state); }
      setSync('Sincronizado na sua conta');
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);
  useEffect(() => { const f = () => setTab((location.hash.slice(1) as Tab) || 'painel'); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);

  /** Toda alteração passa por aqui: copia, altera, salva no aparelho e (com atraso) na conta. */
  const change = (fn: (draft: State) => void) => {
    const next = structuredClone(S);
    fn(next);
    next.upd = Date.now();
    setS(next);
    saveLocal(next);
    if (session) {
      clearTimeout(timer.current);
      setSync('Sincronizando…');
      timer.current = window.setTimeout(() => {
        saveRemote(session, next).then((t) => { if (t) setToken(t); setSync('Sincronizado na sua conta'); })
          .catch(() => setSync('Sem sincronizar (salvo neste aparelho)'));
      }, 900);
    }
  };

  return (
    <>
      <header className="top">
        <div><p className="mut sm">Engenharia de Sistemas · N-20242 · noturno</p><h1>Planner de curso e carreira</h1></div>
        <div className="row"><span className="mut sm">{sync}</span><Account session={session} /></div>
      </header>
      <nav>{TABS.map(([k, l]) => <a key={k} href={'#' + k} className={tab === k ? 'on' : ''}>{l}</a>)}</nav>
      <main>
        {tab === 'painel' && <Painel S={S} change={change} />}
        {tab === 'materias' && <Materias S={S} change={change} />}
        {tab === 'curriculo' && <Curriculo S={S} change={change} />}
        {tab === 'plano' && <Plano S={S} change={change} />}
        {tab === 'calendario' && <Calendario S={S} change={change} token={token} setToken={setToken} logged={!!session} />}
      </main>
    </>
  );
}

/** Baixa um arquivo gerado no navegador (funciona rodando localmente). */
function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

type P = { S: State; change: (fn: (d: State) => void) => void };

function Account({ session }: { session: Session | null }) {
  if (!supabase) return null;
  if (session) return <button className="sm" onClick={() => supabase!.auth.signOut()}>Sair</button>;
  return <button className="pri sm" onClick={() => supabase!.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin } })}>Entrar com Google</button>;
}

function Card({ children }: { children: ReactNode }) { return <div className="card">{children}</div>; }

function Bar({ v, ghost, max, color }: { v: number; ghost: number; max: number; color: string }) {
  const w = (x: number) => `${Math.min(100, (x / Math.max(max, 1)) * 100)}%`;
  return <div className="bar"><i className="ghost" style={{ width: w(ghost), background: color }} /><i style={{ width: w(v), background: color }} /></div>;
}

function Painel({ S, change }: P) {
  const A = integration(S), B = integration(S, true);
  const sems = allSemesters(S).filter((s) => s !== 'Anterior' && s !== 'Aproveitamento');
  const ns = sems.map((s) => [s, nsg(S, s)] as const).filter(([, v]) => v != null);
  const used = livesUsed(S);
  return (
    <div className="grid2">
      <section className="stack">
        <div className="row">
          <Card><span className="mut sm">NSG geral</span><div className="big">{fx(nsgOverall(S))}</div></Card>
          <Card><span className="mut sm">Último NSG {ns.length ? ns[ns.length - 1][0] : ''}</span><div className="big">{fx(ns.length ? ns[ns.length - 1][1] : null)}</div></Card>
        </div>
        <h2>{A.total} de 3.600h integralizadas</h2>
        <Card>
          {[3, 4, 16].map((g) => <GroupRow key={g} g={g} v={A.by[g] || 0} p={B.by[g] || 0} />)}
          <div className="gl"><span><b>Optativas</b></span><span className="sm">{A.opt}/675h</span><Bar v={A.opt} ghost={B.opt} max={675} color="var(--amb)" /></div>
          {OPTIONAL_GROUPS.map((g) => <GroupRow key={g} g={g} v={A.by[g] || 0} p={B.by[g] || 0} />)}
        </Card>
      </section>
      <section className="stack">
        <h2>NSG por semestre</h2>
        <Card>
          <div className="nsg">{ns.map(([s, v]) => <div key={s}><b>{fx(v)}</b><i style={{ height: `${Math.max(4, v!)}%` }} /><span className="mut">{s}</span></div>)}</div>
          <p className="sm mut">Fórmula do SIGA: Σ(nota × créditos) ÷ Σ créditos, sem trancadas nem aproveitamentos.</p>
        </Card>
        <Card>
          <div className="row between"><b>Vidas: NSG abaixo de {S.cfg.corte}</b>
            <span className="row">{Array.from({ length: S.cfg.vidas }, (_, k) => <span key={k} className="dot big-dot" style={{ background: k < used.length ? 'var(--red)' : 'var(--grn)' }} />)}</span></div>
          <p className="sm">{used.length ? `Usadas: ${used.join(', ')}. ` : ''}Restam <b>{Math.max(0, S.cfg.vidas - used.length)}</b>.</p>
          <div className="kv">{sems.map((s) => (
            <label key={s} className="row between sm">{s}: app {fx(nsg(S, s))} · SIGA
              <input defaultValue={S.siga[s] ?? ''} inputMode="decimal" style={{ width: 90 }} onBlur={(e) => change((d) => { d.siga[s] = e.target.value; })} /></label>))}</div>
        </Card>
        <HistoryImport change={change} />
        <BackupImport S={S} change={change} />
      </section>
    </div>
  );
}

function GroupRow({ g, v, p }: { g: number; v: number; p: number }) {
  const G = GROUPS[g]; if (!G) return null;
  const color = g === 3 ? 'var(--blue)' : g === 16 ? 'var(--grn)' : g === 4 ? 'var(--ink)' : 'var(--amb)';
  return <div className="gl"><span>{G.nome} <span className="mut sm">· grupo {g}</span></span><span className="sm">{Math.min(v, G.max_h)}/{G.min_h === G.max_h ? G.max_h : `${G.min_h}–${G.max_h}`}h</span><Bar v={v} ghost={p} max={G.max_h} color={color} /></div>;
}

function HistoryImport({ change }: Pick<P, 'change'>) {
  const [msg, setMsg] = useState('');
  return (
    <Card>
      <b>Atualizar com o histórico do SIGA</b>
      <p className="sm mut">O app lê só disciplinas, notas e NSG. Nenhum dado pessoal é guardado.</p>
      <input type="file" accept="application/pdf" onChange={async (e) => {
        const f = e.target.files?.[0]; if (!f) return;
        setMsg('Lendo…');
        try {
          const { loadPdfJs } = await import('./pdf');
          const { parseHistPdf } = await import('./domain/parsers/historico');
          const H = await parseHistPdf(await loadPdfJs(), new Uint8Array(await f.arrayBuffer()));
          if (!H.at.length) { setMsg('Não encontrei disciplinas nesse PDF.'); return; }
          change((d) => applyHistory(d, H));
          setMsg(`${H.at.length} registros em ${[...new Set(H.at.map((a) => a.sem))].join(', ')}.`);
        } catch (err) { setMsg('Não consegui ler: ' + (err as Error).message); }
      }} />
      <p className="sm mut">{msg}</p>
    </Card>
  );
}

function BackupImport({ S, change }: P) {
  const [msg, setMsg] = useState('');
  return (
    <Card>
      <b>Backup dos seus dados</b>
      <p className="sm mut">Os dados ficam neste navegador. Baixe um backup de vez em quando e guarde no Drive.</p>
      <button className="sm" onClick={() => download(`planner-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(S), 'application/json')}>Baixar backup</button>
      <p className="sm mut">Importar (do protótipo ou de um backup) substitui os dados deste app:</p>
      <input type="file" accept="application/json,.json" onChange={async (e) => {
        const f = e.target.files?.[0]; if (!f) return;
        try {
          const data = normalize(JSON.parse(await f.text()));
          if (!data.at.length) { setMsg('Esse arquivo não tem disciplinas.'); return; }
          change((d) => { Object.assign(d, data); });
          setMsg(`Importado: ${data.at.length} registros.`);
        } catch { setMsg('Arquivo inválido.'); }
      }} />
      <p className="sm mut">{msg}</p>
    </Card>
  );
}

function Materias({ S, change }: P) {
  const sems = allSemesters(S);
  const [sem, setSem] = useState(() => S.at.find((a) => a.st === 'cur')?.sem ?? sems[sems.length - 1] ?? '2027/1');
  const items = S.at.filter((a) => a.sem === sem);
  return (
    <>
      <div className="row between"><h2>Matérias de <select value={sem} onChange={(e) => setSem(e.target.value)}>{sems.map((s) => <option key={s}>{s}</option>)}</select></h2>
        <span className="chip">NSG <b>{fx(nsg(S, sem))}</b></span></div>
      <div className="sems">{items.map((a) => <MateriaCard key={a.id} a={a} change={change} />)}</div>
      {!items.length && <p className="mut">Nada neste semestre.</p>}
    </>
  );
}

function MateriaCard({ a, change }: { a: Attempt; change: P['change'] }) {
  const i = info(a), g = gradeStat(a), f = finalGrade(a);
  const upd = (fn: (x: Attempt) => void) => change((d) => { const x = d.at.find((y) => y.id === a.id); if (x) fn(x); });
  const dur = a.h?.length ? a.h.reduce((s, x) => s + (+x.f.slice(0, 2) * 60 + +x.f.slice(3)) - (+x.i.slice(0, 2) * 60 + +x.i.slice(3)), 0) / a.h.length / 60 : 100 / 60;
  const lim = Math.floor((i.ch * 0.25) / dur);
  return (
    <div className="card stack">
      <div><b>{a.c}</b> {i.t}
        <div className="row"><span className="chip">{i.ch}h</span><span className="chip">{i.fora ? 'Fora do currículo' : GROUPS[i.g]?.nome}</span>
          <select value={a.st} onChange={(e) => upd((x) => { x.st = e.target.value as Status; })}>{Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div></div>
      <div><b className="sm">Presença</b>
        <div className="row"><button className="sm" onClick={() => upd((x) => { x.falt = Math.max(0, x.falt - 1); })}>−</button><span><b>{a.falt}</b> faltas de {lim}</span><button className="sm" onClick={() => upd((x) => { x.falt += 1; })}>+</button></div></div>
      <div><b className="sm">Parciais</b>
        {a.av.map((x, k) => (
          <div className="av" key={k}>
            <input defaultValue={x.nm} onBlur={(e) => upd((y) => { y.av[k].nm = e.target.value; })} />
            <input defaultValue={x.v} placeholder="valor" inputMode="decimal" onBlur={(e) => upd((y) => { y.av[k].v = num(e.target.value); })} />
            <input defaultValue={x.n} placeholder="nota" inputMode="decimal" onBlur={(e) => upd((y) => { y.av[k].n = num(e.target.value); })} />
            <button className="x" onClick={() => upd((y) => { y.av.splice(k, 1); })}>✕</button>
          </div>))}
        <button className="sm" onClick={() => upd((x) => { x.av.push({ nm: `Prova ${x.av.length + 1}`, v: '', n: '' }); })}>+ avaliação</button>
        {g.pct != null && <p className="sm">Na escala de 100: <b style={{ color: g.pct >= 60 ? 'var(--grn)' : 'var(--red)' }}>{fx(g.pct, 1)}</b>{g.mode === 'pontos' && g.D !== 100 ? ` (avaliações somam ${g.D} pts; convertido para 100)` : ''}</p>}
      </div>
      <label className="row sm">Nota final <input defaultValue={a.nota} placeholder={f != null ? String(f) : ''} inputMode="decimal" style={{ width: 80 }} onBlur={(e) => upd((x) => { x.nota = num(e.target.value); })} /></label>
      <div><b className="sm">Checklist</b>
        {a.it.map((x, k) => <label key={k} className="row sm"><input type="checkbox" checked={x.ok} onChange={(e) => upd((y) => { y.it[k].ok = e.target.checked; })} /><span className={x.ok ? 'done' : ''}>{x.t}</span>{x.d && <span className="mut">{x.d}</span>}</label>)}
        <form className="row" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); const t = String(fd.get('t') || '').trim(); if (!t) return; upd((x) => { x.it.push({ t, d: String(fd.get('d') || ''), ok: false }); }); e.currentTarget.reset(); }}>
          <input name="t" placeholder="Lista 3, VPL 5…" /><input name="d" type="date" /><button className="sm">+</button></form></div>
    </div>
  );
}

function Curriculo({ S, change }: P) {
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
              {c.prereqs.map((p) => <span key={p} className="sm" style={{ color: isApproved(S, p) ? 'var(--grn)' : 'var(--red)' }}>{p} </span>)}</div>
              <span className="sm">{st ?? <button className="sm" onClick={() => change((d) => { newAttempt(d, c.codigo, sem, 'pl'); })}>Planejar</button>}</span></div>);
          })}</div>))}
    </section>
  );
}

function Plano({ S, change }: P) {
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

function Calendario({ S, change, token, setToken, logged }: P & { token: string | null; setToken: (t: string) => void; logged: boolean }) {
  const sems = allSemesters(S, ['2027/1']).filter((s) => /\d{4}\/\d/.test(s));
  const [copied, setCopied] = useState(false);
  return (
    <section className="stack" style={{ maxWidth: 720 }}>
      <h2>Google Agenda</h2>
      <p className="mut">Defina início e fim de cada semestre. O app gera o calendário com aulas, rotina e tarefas a cada alteração, e o Google atualiza sozinho pelo link.</p>
      <Card>{sems.map((s) => (
        <div key={s} className="row"><b style={{ width: 70 }}>{s}</b>
          <label className="row sm">Início <input type="date" defaultValue={S.cal[s]?.ini ?? ''} onChange={(e) => change((d) => { d.cal[s] = { ...d.cal[s], ini: e.target.value }; })} /></label>
          <label className="row sm">Fim <input type="date" defaultValue={S.cal[s]?.fim ?? ''} onChange={(e) => change((d) => { d.cal[s] = { ...d.cal[s], fim: e.target.value }; })} /></label>
          <span className="mut sm">{semItems(S, s).length} matérias</span></div>))}</Card>
      <Card>
        <b>Arquivo para o Google Agenda</b>
        <p className="sm mut">Gera um .ics com aulas, rotina e tarefas dos semestres com datas. No Google Agenda (computador): Configurações → Importar e exportar → Importar. Se mudar a grade, apague a agenda “UFMG” e importe de novo.</p>
        <button className="pri sm" disabled={!semestersWithDates(S).length} onClick={() => download('ufmg.ics', buildIcs(S, semestersWithDates(S)), 'text/calendar')}>Baixar arquivo .ics</button>
      </Card>
      {!supabase && <p className="sm mut">O link de assinatura automática precisa de um servidor (Supabase, ver docs/DEPLOY.md). Rodando só no seu PC, use o arquivo acima.</p>}
      {supabase && !logged && <div className="alert warn">Entre com Google para gerar o seu link.</div>}
      {token && (
        <Card>
          <p className="sm">Seu link secreto. Quem tiver o link vê suas aulas e sua rotina.</p>
          <code className="link">{calendarUrl(token)}</code>
          <div className="row">
            <button className="pri sm" onClick={() => navigator.clipboard.writeText(calendarUrl(token)).then(() => setCopied(true))}>{copied ? 'Copiado' : 'Copiar link'}</button>
            <button className="sm" onClick={() => rotateToken().then((t) => t && setToken(t))}>Gerar novo link</button>
          </div>
          <ol className="sm"><li>No Google Agenda (computador): Outras agendas → + → Do URL.</li><li>Cole o link e adicione. O Google atualiza a cada algumas horas.</li></ol>
        </Card>)}
    </section>
  );
}
