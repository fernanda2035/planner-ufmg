import { useMemo } from 'react';
import { todayYmd } from '../domain/concursos';
import { concursoFocus, inDays, semesterCards, type Countdown, type SubjectCard } from '../domain/inicio';
import { integration, livesUsed, nsgOverall } from '../domain/rules';
import { fmtDur, studyStreak, topicName, weekStudy } from '../domain/estudo';
import { upcomingPrazos } from '../domain/prazos';
import { Empty, Icon, Ring, fx } from '../ui';
import { Agora } from './Edital';
import Painel from './Painel';
import Semana from './Semana';
import type { P } from './types';

const dataBR = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;

/** Início: o concurso, as matérias de agora, a semana e o resumo do curso, nessa ordem. */
export default function Inicio({ S, change }: P) {
  const today = todayYmd();
  const foco = useMemo(() => concursoFocus(S, today), [S, today]);
  const { sem, cards } = useMemo(() => semesterCards(S, today), [S, today]);
  return (
    <div className="inicio">
      <section aria-label="Concursos">
        {foco.alvo
          ? <ConcursoHero k={foco.alvo} />
          : <a href="#concursos" className="card hero hero-empty"><span><b>Cadastre seu concurso-alvo</b><span className="sm">A contagem até a prova aparece aqui.</span></span><Icon name="chevron" /></a>}
        {foco.treino && <ConcursoMini k={foco.treino} />}
      </section>

      <section aria-labelledby="mat-t">
        <div className="sec-h"><h2 id="mat-t">Matérias de {sem}</h2><a href="#materias" className="sec-link">Ver todas</a></div>
        {cards.length
          ? <ul className="subj-row">{cards.map((c) => <SubjectTile key={c.a.id} c={c} />)}</ul>
          : <div className="card"><Empty title="Nenhuma matéria neste semestre" action={<a className="btn pri" href="#mais">Importar histórico do SIGA</a>}>Importe o histórico ou planeje matérias no Currículo.</Empty></div>}
      </section>

      <Prazos S={S} today={today} />

      <section aria-labelledby="agora-t">
        <div className="sec-h"><h2 id="agora-t">O que estudar agora</h2><a href="#estudar" className="sec-link">Edital</a></div>
        <div className="card"><Agora S={S} change={change} today={today} compact /></div>
      </section>

      <EstudoMini S={S} today={today} />

      <Semana S={S} />

      <Resumo S={S} />

      <details className="more-details">
        <summary>Detalhes do curso: NSG por semestre, vidas e simulador</summary>
        <Painel S={S} change={change} />
      </details>
    </div>
  );
}

function ConcursoHero({ k }: { k: Countdown }) {
  const nome = [k.c.org, k.c.cargo].filter(Boolean).join(' · ') || 'Concurso';
  return (
    <a href="#concursos" className="card hero">
      <span className="hero-k">Seu alvo</span>
      <span className="hero-t">{nome}</span>
      {k.prova != null
        ? <span className="hero-n"><b>{k.prova}</b> {k.prova === 1 ? 'dia' : 'dias'} até a prova</span>
        : <span className="hero-n hero-n-sm">{k.c.prova ? 'Prova já feita' : 'Prova ainda sem data'}</span>}
      {k.next && k.next.k !== 'prova' && (
        <span className={'hero-next' + (k.next.days <= 7 ? ' hot' : '')}>{k.next.label}: {inDays(k.next.days)} ({dataBR(k.next.date)})</span>)}
    </a>
  );
}

function ConcursoMini({ k }: { k: Countdown }) {
  const nome = [k.c.org, k.c.cargo].filter(Boolean).join(' · ') || 'Concurso';
  return (
    <a href="#concursos" className="card mini">
      <span className="chip">Treino</span>
      <span className="mini-t"><b>{nome}</b>{k.next && <span className={'sm ' + (k.next.days <= 7 ? 'red-t' : 'mut')}>{k.next.label} {inDays(k.next.days)}</span>}</span>
      <Icon name="chevron" size={20} />
    </a>
  );
}

function SubjectTile({ c }: { c: SubjectCard }) {
  const pct = c.lim > 0 ? Math.min(1, c.falt / c.lim) : 0;
  const tone = c.risk === 'bad' ? 'var(--red)' : c.risk === 'warn' ? 'var(--amb)' : 'var(--grn)';
  return (
    <li className={'card subj ' + c.risk}>
      <a href="#materias" className="subj-a">
        <span className="subj-top"><b>{c.code}</b>{c.risk !== 'ok' && <span className="subj-flag" style={{ background: tone }} aria-hidden="true" />}</span>
        <span className="subj-name">{c.title}</span>
        <span className="subj-media"><Ring value={(c.media ?? 0) / 100} size={54} stroke={7} color={c.media == null ? 'var(--track)' : c.media < 60 ? 'var(--red)' : 'var(--grn)'}>{c.media == null ? '—' : fx(c.media, 0)}</Ring>
          <span className="sm mut">média<br />atual</span></span>
        <span className="sm">Faltas <b>{c.falt}</b> de {c.lim}</span>
        <span className="progress" aria-hidden="true"><i style={{ width: `${pct * 100}%`, background: pct >= 1 ? 'var(--red)' : pct >= 0.75 ? 'var(--amb)' : 'var(--grn)' }} /></span>
        <span className={'sm subj-next ' + (c.next && c.next.days <= 2 ? 'red-t' : 'mut')}>{c.next ? `${c.next.t} · ${inDays(c.next.days)}` : 'Sem entregas marcadas'}</span>
        {c.why.length > 0 && <span className="sr">Atenção: {c.why.join(', ')}.</span>}
      </a>
    </li>
  );
}

function Resumo({ S }: Pick<P, 'S'>) {
  const A = integration(S), used = livesUsed(S).length, left = Math.max(0, S.cfg.vidas - used);
  return (
    <section className="card resumo" aria-labelledby="res-t">
      <h2 id="res-t" className="sr">Resumo do curso</h2>
      <Ring value={A.total / 3600} size={96} stroke={11} color="var(--blue)"><span>{Math.round((A.total / 3600) * 100)}%</span></Ring>
      <div className="resumo-g">
        <span><span className="sm mut">Integralizadas</span><b>{A.total.toLocaleString('pt-BR')}h</b><span className="sm mut">de 3.600h</span></span>
        <span><span className="sm mut">NSG geral</span><b>{fx(nsgOverall(S))}</b></span>
        <span><span className="sm mut">Vidas</span><b className="vidas">{Array.from({ length: S.cfg.vidas }, (_, i) => <i key={i} className={i < left ? 'on' : ''} />)}</b><span className="sm mut">{left} de {S.cfg.vidas}</span></span>
      </div>
    </section>
  );
}

/** Estudo da semana em uma linha; com cronômetro ligado, mostra o que está estudando. */
function EstudoMini({ S, today }: Pick<P, 'S'> & { today: string }) {
  const w = weekStudy(S, today), streak = studyStreak(S, today), run = S.est.run;
  return (
    <a href="#estudar" className={'card estudo-mini' + (run ? ' on' : '')}>
      <Ring value={w.total / (w.meta || 1)} size={52} stroke={7} color={w.total >= w.meta ? 'var(--grn)' : 'var(--blue)'}><Icon name="timer" size={20} /></Ring>
      <span className="stack" style={{ gap: 2 }}>
        {run ? <><b>Estudando agora</b><span className="sm mut">{topicName(S, run.t)}</span></>
          : <><b>{fmtDur(w.total)} de estudo esta semana</b><span className="sm mut">Meta {fmtDur(w.meta)}{streak ? ` · 🔥 ${streak} dia${streak > 1 ? 's' : ''} seguido${streak > 1 ? 's' : ''}` : ''}</span></>}
      </span>
      <Icon name="chevron" />
    </a>
  );
}

/** Próximas provas e entregas (3 semanas). */
function Prazos({ S, today }: Pick<P, 'S'> & { today: string }) {
  const list = upcomingPrazos(S, today, 21).slice(0, 5);
  return (
    <section aria-labelledby="prz-t">
      <div className="sec-h"><h2 id="prz-t">Provas e entregas</h2><a href="#materias" className="sec-link">Editar</a></div>
      <div className="card">
        {list.length ? <ul className="prazos">{list.map((p) => (
          <li key={p.key} className={p.days <= 1 ? 'soon' : ''}>
            <span className="prz-ico" aria-hidden="true">{p.kind === 'prova' ? '📝' : '📌'}</span>
            <span><b>{p.c}</b> {p.label}<span className="sm mut" style={{ display: 'block' }}>{p.kind === 'prova' ? 'Prova' : 'Entrega'} · {dataBR(p.date)}{p.hr ? ` às ${p.hr}` : ''}</span></span>
            <span className={'chip' + (p.days <= 1 ? ' chip-warn' : '')}>{inDays(p.days)}</span>
          </li>))}</ul>
          : <p className="sm mut" style={{ margin: 0 }}>Nada nas próximas 3 semanas. Coloque a data das provas e entregas em Matérias para aparecerem aqui e virarem lembrete no Google Agenda.</p>}
      </div>
    </section>
  );
}
