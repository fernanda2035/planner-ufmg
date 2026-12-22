import { DIAS, toMin } from '../domain/rules';
import { sharedCh, sharedGroup, sharedName, type SharedGrade } from '../domain/share';
import { Trem } from '../ui';
import WeekBoard, { Key, groupColor, type Blk } from './WeekBoard';

/** Grade aberta por link: só leitura, sem login, sem nada da conta de quem abriu. */
export default function GradeCompartilhada({ g }: { g: SharedGrade }) {
  const blocks: Blk[] = g.items.flatMap((x) => x.h.map((h, k) => ({
    key: x.c + k, d: h.d, i: toMin(h.i), f: toMin(h.f), label: x.c, sub: x.tu, kind: 'full' as const,
    color: groupColor(sharedGroup(x)), title: `${x.c} ${sharedName(x)} · turma ${x.tu}`,
  })));
  const ch = g.items.reduce((s, x) => s + sharedCh(x), 0);
  const sat = g.items.some((x) => x.h.some((h) => h.d === 6));
  const leave = () => { history.replaceState(null, '', location.pathname); location.reload(); };
  return (
    <main className="shared page-narrow stack-lg">
      <header className="shared-h">
        <Trem mood="feliz" size={72} />
        <div><span className="sm mut">Grade compartilhada pelo Planner UFMG</span><h1>Semestre {g.sem}</h1>
          <span className="chip">{g.items.length} disciplinas · {ch}h</span></div>
      </header>
      {g.items.length ? <>
        <WeekBoard days={sat ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5]} blocks={blocks} legend={<>
          <Key color="var(--blue)">obrigatória</Key><Key color="var(--amb)">optativa</Key><Key color="var(--grn)">complementar</Key></>} />
        <div className="card stack">
          {g.items.map((x) => (
            <div key={x.c}>
              <div><i className="dot" style={{ background: groupColor(sharedGroup(x)) }} /> <b>{x.c}</b> {sharedName(x)}</div>
              <div className="sm mut">{[x.tu && `turma ${x.tu}`, `${sharedCh(x)}h`, x.campus, x.h.length ? x.h.map((h) => `${DIAS[h.d]} ${h.i}–${h.f}`).join(' · ') : 'sem horário'].filter(Boolean).join(' · ')}</div>
            </div>))}
        </div></> : <div className="card"><p>Esta grade está vazia.</p></div>}
      <p className="sm mut">O link leva só as disciplinas, turmas e horários. Nada de notas ou dados pessoais.</p>
      <button className="pri" onClick={leave}>Abrir o Planner</button>
    </main>
  );
}
