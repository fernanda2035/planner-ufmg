import { useMemo, useRef, useState } from 'react';
import WeekBoard, { Key, groupColor, type Blk } from './WeekBoard';
import { ROUTINE_COLOR } from './Rotina';
import { addDays, agendaHash, classesUntil, googleEvents, weekLabel, weekStart, weekView, weekdayOf, ymd } from '../domain/agenda';
import { DIAS } from '../domain/rules';
import type { State, Weekday } from '../domain/types';

const WEEK: Weekday[] = [1, 2, 3, 4, 5, 6, 0];

/** Quadro da semana: começa na semana de hoje; setas (ou deslizar no celular) passam a semana. */
export default function Semana({ S }: { S: State }) {
  const today = ymd(new Date());
  const [monday, setMonday] = useState(() => weekStart(today));
  const W = useMemo(() => weekView(S, monday), [S, monday]);
  const go = (n: number) => setMonday((m) => addDays(m, 7 * n));
  const touch = useRef<number | null>(null);

  // Semestre desta semana e até quando vão as aulas.
  const sem = W.sems[0];
  const until = sem ? classesUntil(S, sem, today) : null;
  const labels = Object.fromEntries(W.dates.map((d) => [weekdayOf(d), <>
    <span className="wk-dn">{DIAS[weekdayOf(d)]}</span><span className="wk-dn1" aria-hidden="true">{DIAS[weekdayOf(d)][0]}</span> <span className="wk-date">{+d.slice(8)}</span>
    {until && d === until.fim && <span className="wk-fim" title="Último dia de aula">fim</span>}
  </>]));
  const hi = W.dates.includes(today) ? weekdayOf(today) : undefined;
  const rot = W.timed.filter((x) => x.src === 'rotina');
  const blocks: Blk[] = W.timed.map((x): Blk => x.src === 'aula'
    ? { key: x.key, d: x.d, i: x.i, f: x.f, label: x.label, sub: x.sub, title: x.title, kind: 'full', color: groupColor(x.g!),
      front: rot.some((y) => y.d === x.d && x.i < y.f && y.i < x.f) }
    : { key: x.key, d: x.d, i: x.i, f: x.f, label: x.label, sub: x.sub, title: x.title, kind: 'soft', color: ROUTINE_COLOR[x.rt!] });

  // Situação no Google do semestre desta semana.
  const pub = sem ? S.cal[sem]?.pub : undefined;
  const changed = !!pub && agendaHash(googleEvents(S, sem)) !== pub.h;

  return (
    <section className="card stack semana" aria-labelledby="semana-t"
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        if (touch.current == null) return;
        const dx = e.changedTouches[0].clientX - touch.current; touch.current = null;
        if (Math.abs(dx) > 60) go(dx < 0 ? 1 : -1);
      }}>
      <div className="row between">
        <div>
          <h2 id="semana-t">{W.dates.includes(today) ? 'Esta semana' : 'Semana'}</h2>
          <p className="sm mut" style={{ margin: 0 }} aria-live="polite">{weekLabel(monday)}{sem ? ` · ${sem}` : ' · férias'}</p>
          {until && <p className="sm" style={{ margin: '2px 0 0' }}><b>{until.over ? `Aulas de ${sem} terminaram em ${br(until.fim)}` : `Aulas até ${DIAS[weekdayOf(until.fim)].toLowerCase()}., ${br(until.fim)}`}</b>{!until.over && <span className="mut"> · {until.weeks === 1 ? 'última semana' : `faltam ${until.weeks} semanas`}</span>}</p>}
        </div>
        <div className="row">
          <button className="sm" onClick={() => go(-1)} aria-label="Semana anterior">‹</button>
          <button className="sm" onClick={() => setMonday(weekStart(today))} disabled={W.dates.includes(today)}>Hoje</button>
          <button className="sm" onClick={() => go(1)} aria-label="Próxima semana">›</button>
        </div>
      </div>

      {W.undated && <p className="alert warn sm" style={{ margin: 0 }}>Sem datas para {sem}: as aulas aparecem em todas as semanas. <a href="#calendario">Defina início e fim</a>.</p>}
      {pub && <p className="sm" style={{ margin: 0 }}><span className={'chip' + (changed ? ' chip-warn' : ' chip-ok')}>{changed ? 'Mudanças ainda não estão no Google Agenda' : 'Igual ao Google Agenda'}</span>{changed && <> · <a href="#calendario">publicar</a></>}</p>}

      {W.allDay.length > 0 && (
        <ul className="semana-dia">
          {W.allDay.map((x) => (
            <li key={x.key} className={x.done ? 'done' : ''}>
              <span className="dot" style={{ background: x.src === 'concurso' ? 'var(--red)' : x.src === 'prova' ? 'var(--amb)' : 'var(--ink)' }} aria-hidden="true" />
              <b>{DIAS[weekdayOf(x.date)]} {+x.date.slice(8)}</b> {x.label}
            </li>))}
        </ul>)}

      {W.timed.length === 0 && W.allDay.length === 0
        ? <p className="mut sm">Nada nesta semana.</p>
        : <WeekBoard days={WEEK} blocks={blocks} px={0.55} empty={[7 * 60, 23 * 60]} labels={labels} hi={hi} legend={<>
            <Key color="var(--blue)">obrigatória</Key><Key color="var(--amb)">optativa</Key><Key color="var(--grn)">complementar</Key>
            {rot.length > 0 && <Key color="#64748b" soft>rotina</Key>}</>} />}
    </section>
  );
}

const br = (d: string) => d.split('-').reverse().join('/');
