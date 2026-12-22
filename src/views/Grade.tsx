import { useEffect, useMemo, useState } from 'react';
import { COURSES, GROUPS, PERICIA } from '../domain/curriculum';
import { applyOffer, attemptFor, defaultPlanSem, mergeOffers, planSemesters, searchOffers, type OfferFilter } from '../domain/grade';
import type { Offer } from '../domain/parsers/oferta';
import { DIAS, analyse, info, isApproved, prereqStatus } from '../domain/rules';
import type { Attempt, State } from '../domain/types';
import WeekBoard, { Key, groupColor, type Blk } from './WeekBoard';
import { clearOffers, loadOffers, offerSemesters, saveOffers } from '../offers-db';
import Magico from './Magico';
import { shareGrade, shareUrl } from '../domain/share';

type P = { S: State; change: (fn: (d: State) => void) => void };
type Prog = { k: number; nf: number; name: string; n: number; t: number };

const MAX_LIST = 60;
const hours = (h: Offer['h']) => h.map((x) => `${DIAS[x.d]} ${x.i}–${x.f}`).join(' · ');

export default function Grade({ S, change }: P) {
  const [sem, setSem] = useState(() => defaultPlanSem(S));
  const [stored, setStored] = useState<string[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [prog, setProg] = useState<Prog | null>(null);
  const [msg, setMsg] = useState('');
  const [magic, setMagic] = useState(false);
  const [f, setF] = useState<OfferFilter>({ q: '', curriculo: true, pendentes: true, noite: false });

  useEffect(() => { offerSemesters().then(setStored).catch(() => setStored([])); }, []);
  useEffect(() => { setMsg(''); loadOffers(sem).then(setOffers).catch(() => setOffers([])); }, [sem]);

  const sems = useMemo(() => planSemesters(S, [...stored, sem]), [S, stored, sem]);

  async function upload(files: FileList) {
    const list = [...files]; if (!list.length) return;
    setMsg('');
    try {
      const { loadPdfJs } = await import('../pdf');
      const { parseOfferPdf } = await import('../domain/parsers/oferta');
      const { PDF_LIMITS } = await import('../domain/parsers/pdf');
      const pdfjs = await loadPdfJs();
      let all = offers, read = 0;
      const other = new Set<string>();
      for (let k = 0; k < list.length; k++) {
        const file = list[k];
        if (file.size > PDF_LIMITS.bytes) throw new Error(`${file.name} passa de ${PDF_LIMITS.bytes / 1024 / 1024} MB.`);
        setProg({ k: k + 1, nf: list.length, name: file.name, n: 0, t: 0 });
        const got = await parseOfferPdf(pdfjs, new Uint8Array(await file.arrayBuffer()),
          (n, t) => setProg({ k: k + 1, nf: list.length, name: file.name, n, t }));
        got.forEach((o) => { if (o.sem && o.sem !== sem) other.add(o.sem); });
        read += got.length;
        all = mergeOffers(all, got);
      }
      await saveOffers(sem, all);
      setOffers(all);
      setStored((s) => [...new Set([...s, sem])]);
      setMsg(`${read} turmas lidas de ${list.length} PDF${list.length > 1 ? 's' : ''}. ${all.length} turmas guardadas para ${sem}.` +
        (other.size ? ` Atenção: o PDF diz ${[...other].join(', ')}.` : '') + (read ? '' : ' Esse arquivo é o “Mapa de oferta por departamento”?'));
    } catch (err) { setMsg('Não consegui ler: ' + (err as Error).message); }
    setProg(null);
  }

  const A = analyse(S, sem);
  const limit = S.cfg.coord ? Math.max(S.cfg.max, 420) : 420;
  const found = searchOffers(S, offers, sem, f);

  return (
    <section className="stack">
      <div className="row between">
        <h2>Grade de <select aria-label="Semestre" value={sem} disabled={!!prog} onChange={(e) => setSem(e.target.value)}>{sems.map((s) => <option key={s}>{s}</option>)}</select></h2>
        <span className="chip"><b style={{ color: A.ch > limit ? 'var(--red-t)' : undefined }}>{A.ch}h</b> de 180–{limit}h</span>
      </div>

      <div className="grid2">
        <div className="stack">
          <div className="card stack">
            <b>Mapas de oferta do SIGA</b>
            <p className="sm mut">Envie um ou mais PDFs do “Mapa de oferta por departamento”. A leitura é feita no navegador e as turmas ficam só neste aparelho (não vão para a conta nem para o backup).</p>
            <input type="file" accept="application/pdf" multiple aria-label="Escolher PDFs do mapa de oferta" disabled={!!prog} onChange={(e) => { if (e.target.files) upload(e.target.files); e.target.value = ''; }} />
            {prog && (
              <div className="stack">
                <span className="sm">Arquivo {prog.k} de {prog.nf} ({prog.name}){prog.t ? ` · página ${prog.n} de ${prog.t}` : ' · abrindo…'}</span>
                <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={prog.t || 1} aria-valuenow={prog.n}>
                  <i style={{ width: `${prog.t ? (prog.n / prog.t) * 100 : 0}%`, background: 'var(--blue)' }} />
                </div>
              </div>)}
            {msg && <p className="sm">{msg}</p>}
            <div className="row between"><span className="sm mut">{offers.length} turmas guardadas para {sem}</span>
              {offers.length > 0 && <button className="sm" onClick={async () => {
                if (!confirm(`Apagar as turmas de ${sem} deste aparelho?`)) return;
                await clearOffers(sem); setOffers([]); setStored((s) => s.filter((x) => x !== sem));
              }}>Apagar mapas</button>}</div>
          </div>

          <div className="card magic-cta">
            <div><b>✨ Modo mágico</b><p className="sm mut">Monto as 3 melhores grades pra você: menos dias, sem choque, respeitando a rotina.</p></div>
            <button className="pri" disabled={!offers.length} onClick={() => setMagic(true)}>Montar pra mim</button>
            {!offers.length && <span className="sm mut">Envie os mapas de oferta primeiro.</span>}
          </div>

          <div className="card stack">
            <input type="search" placeholder="Buscar por código ou nome" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} aria-label="Buscar turma" />
            <div className="row">
              <label className="row sm"><input type="checkbox" checked={f.curriculo} onChange={(e) => setF({ ...f, curriculo: e.target.checked })} />do meu currículo</label>
              <label className="row sm"><input type="checkbox" checked={f.pendentes} onChange={(e) => setF({ ...f, pendentes: e.target.checked })} />ainda não aprovadas</label>
              <label className="row sm"><input type="checkbox" checked={f.noite} onChange={(e) => setF({ ...f, noite: e.target.checked })} />a partir das 17h</label>
            </div>
            {!offers.length ? <p className="sm mut">Envie os mapas de oferta para ver as turmas.</p> : <>
              <p className="sm mut">{f.q.trim() ? `${found.length} turmas encontradas` : 'Sugestões: obrigatórias liberadas e optativas ★ perícia'}{found.length > MAX_LIST ? ` (mostrando ${MAX_LIST})` : ''}.</p>
              {found.slice(0, MAX_LIST).map((o) => <OfferRow key={o.c + '|' + o.tu} o={o} S={S} sem={sem} change={change} />)}
              {!found.length && <p className="sm mut">Nenhuma turma.</p>}
            </>}
          </div>
        </div>

        <div className="stack">
          <Week A={A} />
          <div className="card stack">
            <label className="row sm"><input type="checkbox" checked={S.cfg.coord} onChange={(e) => change((d) => { d.cfg.coord = e.target.checked; })} />Tenho autorização do coordenador</label>
            {S.cfg.coord && <label className="row sm">Novo limite <input type="number" min={420} step={15} defaultValue={Math.max(S.cfg.max, 420)} style={{ width: 90 }}
              onBlur={(e) => change((d) => { d.cfg.max = Math.max(420, +e.target.value || 420); })} />h por semestre</label>}
          </div>
          {A.alerts.length ? A.alerts.map(([k, t], n) => <div key={n} className={'alert ' + (k === 'warn' ? 'warn' : '')}>{t}</div>)
            : A.items.length > 0 && <p className="sm" style={{ color: 'var(--grn-t)' }}>Nenhum alerta nesta grade.</p>}
          <div className="card">
            <div className="row between"><b>Na grade</b>{A.items.length > 0 && <ShareButton S={S} sem={sem} />}</div>
            {!A.items.length && <p className="sm mut">Nada planejado para {sem}.</p>}
            {A.items.map((a) => <GradeItem key={a.id} a={a} clash={A.clash.has(a.id)} change={change} />)}
          </div>
        </div>
      </div>
      {magic && <Magico S={S} change={change} sem={sem} offers={offers} onClose={() => setMagic(false)} />}
    </section>
  );
}

function OfferRow({ o, S, sem, change }: P & { o: Offer; sem: string }) {
  const a = attemptFor(S, o.c, sem), here = a?.tu === o.tu;
  const pend = prereqStatus(S, o.c, sem).filter((p) => !p.ok).map((p) => p.p);
  return (
    <div className="prow">
      <div>
        {PERICIA.has(o.c) && <span title="Útil para perícia">★ </span>}<b>{o.c}</b> {COURSES[o.c]?.nome ?? o.t} <span className="mut sm">· turma {o.tu} · {o.ch}h</span>
        <div className="sm">{o.h.length ? hours(o.h) : <span className="mut">sem horário no mapa</span>}</div>
        <div className="sm mut">{[o.pr, o.vg ? `${o.vg} vagas` : ''].filter(Boolean).join(' · ')}</div>
        <div className="row">
          {!COURSES[o.c] && <span className="chip">Fora do currículo</span>}
          {isApproved(S, o.c) && <span className="chip" style={{ color: 'var(--grn-t)' }}>Já aprovada</span>}
          {pend.length > 0 && <span className="chip" style={{ color: 'var(--red-t)' }}>Pede {pend.join(', ')}</span>}
        </div>
      </div>
      <span>{here
        ? <button className="sm" onClick={() => change((d) => { d.at = d.at.filter((x) => x.id !== a!.id || x.st !== 'pl'); })} disabled={a!.st !== 'pl'}>Tirar</button>
        : <button className={'sm' + (a ? '' : ' pri')} onClick={() => change((d) => { applyOffer(d, sem, o); })}>{a ? 'Trocar turma' : 'Adicionar'}</button>}</span>
    </div>
  );
}

function GradeItem({ a, clash, change }: { a: Attempt; clash: boolean; change: P['change'] }) {
  const i = info(a);
  return (
    <div className="prow">
      <div><span className="dot" style={{ background: clash ? 'var(--red)' : groupColor(i.g) }} /> <b>{a.c}</b> {i.t}
        <div className="sm mut">{[a.tu && `turma ${a.tu}`, `${i.ch}h`, i.fora ? 'fora do currículo' : GROUPS[i.g]?.nome, a.campus].filter(Boolean).join(' · ')}</div></div>
      {a.st === 'pl'
        ? <button className="sm" onClick={() => change((d) => { d.at = d.at.filter((x) => x.id !== a.id); })}>Tirar</button>
        : <span className="sm mut">Cursando</span>}
    </div>
  );
}

function Week({ A }: { A: ReturnType<typeof analyse> }) {
  const blocks: Blk[] = A.slots.map((x, k) => {
    const bad = A.slots.some((y) => y.d === x.d && y.a !== x.a && x.i < y.f && y.i < x.f);
    return { key: x.a.id + k, d: x.d, i: x.i, f: x.f, label: x.a.c, sub: x.a.tu, kind: bad ? 'bad' : 'soft',
      color: bad ? 'var(--red)' : groupColor(info(x.a).g), title: `${x.a.c} ${info(x.a).t} · ${x.a.tu ?? ''} · ${x.a.campus ?? ''}` };
  });
  return <WeekBoard days={[1, 2, 3, 4, 5, 6]} blocks={blocks} legend={<>
    <Key color="var(--blue)">obrigatória</Key><Key color="var(--amb)">optativa</Key><Key color="var(--grn)">complementar</Key><Key color="var(--red)">choque</Key></>} />;
}

/** Gera o link da semana (só disciplinas, turmas e horários) e abre o compartilhar do celular. */
function ShareButton({ S, sem }: { S: State; sem: string }) {
  const [msg, setMsg] = useState('');
  const go = async () => {
    const url = shareUrl(location.origin, shareGrade(S, sem));
    try {
      if (navigator.share) { await navigator.share({ title: `Minha grade de ${sem}`, url }); return; }
      await navigator.clipboard.writeText(url); setMsg('Link copiado!');
    } catch (e) { if ((e as Error).name !== 'AbortError') { prompt('Copie o link:', url); } }
    setTimeout(() => setMsg(''), 2500);
  };
  return <span className="row" style={{ gap: 6 }}>{msg && <span className="sm" style={{ color: 'var(--grn-t)' }}>{msg}</span>}<button className="sm" onClick={go}>Compartilhar</button></span>;
}
