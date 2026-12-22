import { OPTIONAL_GROUPS, GROUPS } from '../domain/curriculum';
import { allSemesters, cursandoSem, finalGrade, info, integration, livesUsed, nsg, nsgOverall, simulateNsg } from '../domain/rules';
import { Bar, Card, fx, num } from '../ui';
import type { P } from './types';

export default function Painel({ S, change }: P) {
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
          <div className="row">
            <label className="row sm" key={'c' + S.cfg.corte}>NSG mínimo <input defaultValue={S.cfg.corte} inputMode="decimal" style={{ width: 70 }}
              onBlur={(e) => { const v = num(e.target.value); change((d) => { d.cfg.corte = v === '' ? 50 : Math.min(100, Math.max(0, v)); }); }} /></label>
            <label className="row sm" key={'v' + S.cfg.vidas}>Total de vidas <input defaultValue={S.cfg.vidas} inputMode="numeric" style={{ width: 60 }}
              onBlur={(e) => { const v = num(e.target.value); change((d) => { d.cfg.vidas = v === '' ? 3 : Math.min(20, Math.max(0, Math.round(v))); }); }} /></label>
          </div>
          <p className="sm mut">Confira nas Normas Gerais de Graduação da UFMG.</p>
          <Simulador S={S} change={change} />
        </Card>
      </section>
    </div>
  );
}

/** Simulador do semestre em curso: NSG projetado e média necessária para ficar no corte. */
function Simulador({ S, change }: P) {
  const sem = cursandoSem(S);
  if (!sem) return <p className="sm mut">Sem disciplinas cursando agora: o simulador aparece quando houver.</p>;
  const r = simulateNsg(S, sem), left = Math.max(0, S.cfg.vidas - livesUsed(S).filter((s) => s !== sem).length);
  const upd = (id: string, v: number | '') => change((d) => { const x = d.at.find((y) => y.id === id); if (x) x.prev = v; });
  return (
    <div className="stack sim">
      <b>Simulador de {sem}</b>
      {r.rows.map(({ a, ch, src, sug }) => (
        <div key={a.id} className="sim-row">
          <span><b>{a.c}</b> {info(a).t} <span className="mut sm">· {ch}h</span></span>
          {a.st === 'cur'
            ? <input key={a.id + String(a.prev ?? '')} aria-label={`Nota esperada em ${a.c}`} defaultValue={a.prev ?? ''} inputMode="decimal" style={{ width: 80 }}
                placeholder={src === 'final' ? fx(finalGrade(a), 0) : sug != null ? fx(sug, 0) : 'nota'}
                onBlur={(e) => { const v = num(e.target.value); upd(a.id, v === '' ? '' : Math.min(100, Math.max(0, v))); }} />
            : <span className="sm">{fx(finalGrade(a), 0)} <span className="mut">lançada</span></span>}
        </div>))}
      <p className="sm mut">Nota esperada de 0 a 100. Vazio usa a nota final já lançada; a sugestão em cinza é a média atual das parciais.</p>
      <div className="row between"><span>NSG projetado{r.missingCh ? ' (só com as notas preenchidas)' : ''}</span>
        <b className="big" style={{ fontSize: 28, color: r.projected == null ? undefined : r.projected < r.corte ? 'var(--red-t)' : 'var(--grn-t)' }}>{fx(r.projected)}</b></div>
      {r.need != null && !r.impossible && (r.need === 0
        ? <div className="alert ok">Mesmo com 0 nas que faltam, o NSG fica em {r.corte} ou mais.</div>
        : <div className="alert warn">Precisa de média <b>{fx(r.need, 1)}</b> nas {r.missingCh}h que faltam para ficar em {r.corte}.</div>)}
      {r.impossible && <div className="alert">{r.need != null
        ? `Nem com 100 nas ${r.missingCh}h que faltam o NSG chega a ${r.corte} (precisaria de ${fx(r.need, 1)}).`
        : `Com essas notas o NSG fica abaixo de ${r.corte}.`} Isso consumiria uma vida: sobrariam {Math.max(0, left - 1)} de {S.cfg.vidas}.</div>}
    </div>
  );
}

function GroupRow({ g, v, p }: { g: number; v: number; p: number }) {
  const G = GROUPS[g]; if (!G) return null;
  const color = g === 3 ? 'var(--blue)' : g === 16 ? 'var(--grn)' : g === 4 ? 'var(--ink)' : 'var(--amb)';
  return <div className="gl"><span>{G.nome} <span className="mut sm">· grupo {g}</span></span><span className="sm">{Math.min(v, G.max_h)}/{G.min_h === G.max_h ? G.max_h : `${G.min_h}–${G.max_h}`}h</span><Bar v={v} ghost={p} max={G.max_h} color={color} /></div>;
}
