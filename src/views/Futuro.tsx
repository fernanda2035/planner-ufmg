import { daysUntil, safeUrl, todayYmd } from '../domain/concursos';
import { CEFR, TITULO_LABEL, interByDeadline, levelsShort, meetsLevel, newId, progress, titlesScore } from '../domain/futuro';
import type { Cefr, CheckItem, Futuro as F, PosRow, State, TituloCat } from '../domain/types';

type P = { S: State; change: (fn: (d: State) => void) => void };
type U = (fn: (f: F, d: State) => void) => void;

const num = (v: string): number | '' => { const n = +v.replace(',', '.'); return v.trim() === '' || Number.isNaN(n) ? '' : n; };
const fx = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
const br = (ymd: string) => ymd.split('-').reverse().join('/');

export default function Futuro({ S, change }: P) {
  const u: U = (fn) => change((d) => fn(d.fut, d));
  return (
    <section className="stack">
      <h2>Futuro</h2>
      <p className="mut sm">Tudo aqui é editável. Os valores iniciais são exemplos para você ajustar, não números oficiais.</p>
      <Pos f={S.fut} u={u} />
      <div className="grid2">
        <Titulos S={S} u={u} />
        <Inter f={S.fut} u={u} />
      </div>
      <div className="grid2">
        <Checklist title="FUMP" k="fump" items={S.fut.fump} u={u} hint="Assistência estudantil: confira datas e documentos no site oficial da FUMP." />
        <Checklist title="Cenex" k="cenex" items={S.fut.cenex} u={u} hint="Cursos de idiomas da Faculdade de Letras: confira datas no site oficial do Cenex." />
      </div>
    </section>
  );
}

const POS_FIELDS: [keyof Omit<PosRow, 'id' | 'tipo'>, string][] = [['dur', 'Duração'], ['custo', 'Custo'], ['ded', 'Exige dedicação'], ['peso', 'Peso em prova de títulos'], ['obs', 'Observações']];

function Pos({ f, u }: { f: F; u: U }) {
  return (
    <div className="stack">
      <h3>Pós-graduação</h3>
      <div className="sems">{f.pos.map((p, k) => (
        <div key={p.id} className="card stack">
          <input className="h-input" aria-label="Tipo de pós" defaultValue={p.tipo} onBlur={(e) => u((x) => { x.pos[k].tipo = e.target.value; })} />
          {POS_FIELDS.map(([key, label]) => (
            <label key={key} className="fld">{label}<input defaultValue={p[key]} onBlur={(e) => u((x) => { x.pos[k][key] = e.target.value; })} /></label>))}
          <button className="sm" onClick={() => { if (confirm(`Tirar “${p.tipo}”?`)) u((x) => { x.pos.splice(k, 1); }); }}>Tirar</button>
        </div>))}</div>
      <div className="row"><button className="sm" onClick={() => u((x, d) => { x.pos.push({ id: newId(d, 'p'), tipo: 'Nova opção', dur: '', custo: '', ded: '', peso: '', obs: '' }); })}>+ opção</button>
        <span className="sm mut">Peso em títulos varia por edital: confira a tabela do edital escolhido.</span></div>
    </div>
  );
}

function Titulos({ S, u }: { S: State; u: U }) {
  const f = S.fut, sc = titlesScore(f);
  const conc = [...S.conc].sort((a, b) => Number(b.alvo) - Number(a.alvo));
  return (
    <div className="card stack">
      <h3 style={{ marginTop: 0 }}>Títulos</h3>
      <div className="row">
        <label className="fld">Edital<select value={f.titConc} onChange={(e) => u((x) => { x.titConc = e.target.value; })}>
          <option value="">— escolha um concurso —</option>
          {conc.map((c) => <option key={c.id} value={c.id}>{[c.org, c.cargo].filter(Boolean).join(' · ') || 'Concurso'}{c.alvo ? '' : ' (treino)'}</option>)}</select></label>
        <label className="fld">Máximo da prova de títulos<input key={'m' + f.titMax} defaultValue={f.titMax} inputMode="decimal" style={{ width: 110 }} onBlur={(e) => u((x) => { x.titMax = num(e.target.value); })} /></label>
      </div>
      {!S.conc.length && <p className="sm mut">Cadastre o concurso na aba Concursos para escolher o edital.</p>}
      <div className="row between"><span>Pontos garantidos</span>
        <b className="big" style={{ fontSize: 28 }}>{fx(sc.capped)}{sc.max != null && <span className="sm mut"> / {fx(sc.max)}</span>}</b></div>
      <p className="sm mut">Se fizer tudo da lista: {fx(sc.max != null ? Math.min(sc.planned, sc.max) : sc.planned)} pontos. Pontos são estimativas pela tabela do edital.</p>
      {f.tit.map((t, k) => (
        <div key={t.id} className="tit">
          <input type="checkbox" aria-label={`Concluído: ${t.t}`} checked={t.ok} onChange={(e) => u((x) => { x.tit[k].ok = e.target.checked; })} />
          <input aria-label="Título" defaultValue={t.t} className={t.ok ? 'done' : ''} onBlur={(e) => u((x) => { x.tit[k].t = e.target.value; })} />
          <select aria-label={`Tipo de ${t.t}`} value={t.cat} onChange={(e) => u((x) => { x.tit[k].cat = e.target.value as TituloCat; })}>
            {Object.entries(TITULO_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <input aria-label={`Pontos de ${t.t}`} defaultValue={t.pts} placeholder="pts" inputMode="decimal" onBlur={(e) => u((x) => { x.tit[k].pts = num(e.target.value); })} />
          <button className="x" aria-label={`Tirar ${t.t}`} onClick={() => u((x) => { x.tit.splice(k, 1); })}>✕</button>
        </div>))}
      <button className="sm" onClick={() => u((x, d) => { x.tit.push({ id: newId(d, 't'), t: '', cat: 'out', ok: false, pts: '' }); })}>+ título</button>
      <p className="sm mut">Na grade, ENG201–ENG203 (Iniciação à Pesquisa) e um TCC com tema forense ajudam aqui.</p>
    </div>
  );
}

function Inter({ f, u }: { f: F; u: U }) {
  const list = interByDeadline(f, todayYmd());
  const idx = (id: string) => f.inter.findIndex((x) => x.id === id);
  return (
    <div className="card stack">
      <h3 style={{ marginTop: 0 }}>Intercâmbio</h3>
      <label className="fld">Meu nível de inglês hoje<select value={f.ingles} onChange={(e) => u((x) => { x.ingles = e.target.value as Cefr; })}>
        <option value="">— não sei —</option>{CEFR.map((c) => <option key={c}>{c}</option>)}</select></label>
      {list.map((it) => {
        const k = idx(it.id), ok = meetsLevel(it.req, f.ingles), short = levelsShort(it.req, f.ingles), link = safeUrl(it.link);
        return (
          <div key={it.id} className="card stack inner">
            <div className="row between">
              <input className="h-input" aria-label="Edital" defaultValue={it.edital} placeholder="Nome do edital" onBlur={(e) => u((x) => { x.inter[k].edital = e.target.value; })} />
              <span className="row">
                {it.days != null && <span className="chip" style={{ color: it.days >= 0 && it.days <= 7 ? 'var(--red-t)' : undefined }}>{it.days < 0 ? 'prazo passou' : it.days === 0 ? 'prazo hoje' : `${it.days} dias`}</span>}
                {ok != null && <span className="chip" style={{ color: ok ? 'var(--grn-t)' : 'var(--red-t)' }}>{ok ? 'nível ok' : `faltam ${short} nível${short === 1 ? '' : 'is'}`}</span>}
              </span>
            </div>
            <div className="form2">
              <label className="fld">País<input defaultValue={it.pais} onBlur={(e) => u((x) => { x.inter[k].pais = e.target.value; })} /></label>
              <label className="fld">Idioma<input defaultValue={it.idioma} onBlur={(e) => u((x) => { x.inter[k].idioma = e.target.value; })} /></label>
              <label className="fld">Inglês exigido<select value={it.req} onChange={(e) => u((x) => { x.inter[k].req = e.target.value as Cefr; })}>
                <option value="">—</option>{CEFR.map((c) => <option key={c}>{c}</option>)}</select></label>
              <label className="fld">Prazo<input type="date" value={it.prazo} onChange={(e) => u((x) => { x.inter[k].prazo = e.target.value; })} /></label>
            </div>
            <label className="fld">Link<input defaultValue={it.link} inputMode="url" placeholder="https://…" onBlur={(e) => u((x) => { x.inter[k].link = e.target.value.trim(); })} /></label>
            {it.link && !link && <div className="alert warn">O link precisa começar com https://.</div>}
            <div className="row between">{link ? <a href={link} target="_blank" rel="noopener noreferrer" className="sm">Abrir edital</a> : <span />}
              <button className="sm" onClick={() => { if (confirm('Tirar este edital?')) u((x) => { x.inter.splice(k, 1); }); }}>Tirar</button></div>
          </div>);
      })}
      <button className="sm" onClick={() => u((x, d) => { x.inter.push({ id: newId(d, 'i'), edital: '', pais: '', idioma: 'Inglês', req: '', prazo: '', link: '' }); })}>+ edital</button>
    </div>
  );
}

function Checklist({ title, k, items, u, hint }: { title: string; k: 'fump' | 'cenex'; items: CheckItem[]; u: U; hint: string }) {
  const p = progress(items), today = todayYmd();
  return (
    <div className="card stack">
      <div className="row between"><h3 style={{ marginTop: 0 }}>{title}</h3><span className="chip">{p.done} de {p.total}</span></div>
      <p className="sm mut">{hint}</p>
      {items.map((x, j) => {
        const days = /^\d{4}-\d{2}-\d{2}$/.test(x.d) ? daysUntil(x.d, today) : null, hot = !x.ok && days != null && days >= 0 && days <= 7;
        return (
          <div key={x.id} className={'ck' + (hot ? ' hot' : '')}>
            <input type="checkbox" aria-label={`Feito: ${x.t}`} checked={x.ok} onChange={(e) => u((f) => { f[k][j].ok = e.target.checked; })} />
            <input aria-label="Item" defaultValue={x.t} className={x.ok ? 'done' : ''} onBlur={(e) => u((f) => { f[k][j].t = e.target.value; })} />
            <input type="date" aria-label={`Data de ${x.t}`} value={x.d} onChange={(e) => u((f) => { f[k][j].d = e.target.value; })} />
            <button className="x" aria-label={`Tirar ${x.t}`} onClick={() => u((f) => { f[k].splice(j, 1); })}>✕</button>
            {hot && <span className="sm" style={{ gridColumn: '2 / -1', color: 'var(--red-t)' }}>Vence {days === 0 ? 'hoje' : `em ${days} dia${days === 1 ? '' : 's'}`} ({br(x.d)})</span>}
          </div>);
      })}
      <button className="sm" onClick={() => u((f, d) => { f[k].push({ id: newId(d, k[0]), t: '', ok: false, d: '' }); })}>+ item</button>
    </div>
  );
}
