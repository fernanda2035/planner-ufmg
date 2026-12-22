import WeekBoard, { Key, groupColor, type Blk } from './WeekBoard';
import { DIAS, info, semItems, toMin } from '../domain/rules';
import type { State, Weekday } from '../domain/types';

const WEEK: Weekday[] = [1, 2, 3, 4, 5, 6, 0];
const ORDER = (d: Weekday) => (d + 6) % 7; // segunda primeiro
const br = (d: string) => d.split('-').reverse().join('/');

/** Dias e horários das matérias do semestre: o que vai para o arquivo ou para o Google. */
export default function AulasSemestre({ S, sem }: { S: State; sem: string }) {
  const items = semItems(S, sem);
  const cal = S.cal[sem];
  const blocks: Blk[] = items.flatMap((a) => (a.h || []).map((h, k): Blk => ({
    key: `${a.id}-${k}`, d: h.d, i: toMin(h.i), f: toMin(h.f), label: a.c, sub: `${h.i}–${h.f}`, kind: 'full',
    color: groupColor(info(a).g), title: `${a.c} ${info(a).t} · ${h.i}–${h.f}`,
  })));
  const used = WEEK.filter((d) => blocks.some((b) => b.d === d));

  return (
    <div className="card stack">
      <div>
        <b>Aulas de {sem}</b>
        <p className="sm mut" style={{ margin: 0 }}>
          {cal?.ini && cal?.fim ? `De ${br(cal.ini)} a ${br(cal.fim)}` : 'Sem datas: preencha início e fim acima.'}
          {' · '}{items.length} {items.length === 1 ? 'matéria' : 'matérias'}
        </p>
      </div>

      {items.length === 0
        ? <p className="sm mut" style={{ margin: 0 }}>Nenhuma matéria planejada ou cursando em {sem}. Monte a grade na aba <a href="#grade">Grade</a>.</p>
        : <ul className="aulas">
            {items.map((a) => {
              const t = info(a);
              const hs = [...(a.h || [])].sort((x, y) => ORDER(x.d) - ORDER(y.d) || toMin(x.i) - toMin(y.i));
              return (
                <li key={a.id}>
                  <span className="dot" style={{ background: groupColor(t.g) }} aria-hidden="true" />
                  <div>
                    <b>{a.c}</b> {t.t}
                    <div className="sm mut">{[a.tu && `Turma ${a.tu}`, a.campus].filter(Boolean).join(' · ')}</div>
                  </div>
                  <div className="aulas-h">
                    {hs.length
                      ? hs.map((h, k) => <span key={k} className="chip">{DIAS[h.d]} {h.i}–{h.f}</span>)
                      : <span className="chip chip-warn" title="Sem horário, não entra na agenda">sem horário</span>}
                  </div>
                </li>);
            })}
          </ul>}

      {blocks.length > 0 && (
        <WeekBoard days={used.length ? used : [1, 2, 3, 4, 5]} blocks={blocks} legend={<>
          <Key color="var(--blue)">obrigatória</Key><Key color="var(--amb)">optativa</Key><Key color="var(--grn)">complementar</Key></>} />)}
    </div>
  );
}
