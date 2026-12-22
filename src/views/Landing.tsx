import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Página inicial para quem não entrou. É PÚBLICA: nada de notas, nomes ou dados da conta aqui.
 */
export default function Landing({ onLogin, error }: { onLogin: () => void; error?: ReactNode }) {
  // Um botão de entrar por vez: o do cabeçalho só aparece quando o principal sai da tela.
  const hero = useRef<HTMLDivElement>(null);
  const [heroVisible, setHeroVisible] = useState(true);
  useEffect(() => {
    if (!hero.current || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(([e]) => setHeroVisible(e.isIntersecting));
    io.observe(hero.current);
    return () => io.disconnect();
  }, []);
  return (
    <div className="lp">
      <header className="lp-top">
        <span className="lp-brand"><Logo /> Planner UFMG</span>
        <button className={'pri sm lp-top-btn' + (heroVisible ? ' off' : '')} onClick={onLogin} tabIndex={heroVisible ? -1 : 0} aria-hidden={heroVisible}>Entrar com Google</button>
      </header>

      <main className="lp-main">
        {error}
        <section className="lp-hero">
          <div className="lp-copy">
            <p className="lp-kicker">Engenharia de Sistemas · UFMG</p>
            <h1>Seu curso, estação por estação.</h1>
            <p className="lp-lead">Notas, grade, rotina e o caminho até a formatura num só lugar. Feito para o celular, salvo na sua conta.</p>
            <div className="row" ref={hero}>
              <GoogleButton onClick={onLogin} />
            </div>
            <p className="sm mut">Grátis. Seus dados ficam só na sua conta.</p>
          </div>
          <Metro />
        </section>

        <section aria-labelledby="lp-o-que">
          <h2 id="lp-o-que" className="lp-h2">O que dá para fazer</h2>
          <ul className="lp-feats">
            <Feat color="var(--blue)" title="Notas e NSG">Lance as parciais e veja a média, o NSG do semestre e quanto falta para passar.</Feat>
            <Feat color="var(--amb)" title="Grade sem choque">Monte o semestre com o mapa de ofertas: avisa choque de horário, pré-requisito e trajeto.</Feat>
            <Feat color="var(--grn)" title="Plano até formar">Projeta os próximos semestres e mostra quantas horas faltam em cada grupo.</Feat>
            <Feat color="var(--blue)" title="Rotina e agenda">Aulas, trabalho e estudo na semana, com link para o Google Agenda.</Feat>
            <Feat color="var(--amb)" title="Concursos">Acompanhe editais, datas e o que estudar para cada prova.</Feat>
            <Feat color="var(--red)" title="Alertas">Faltas perto do limite, semestre abaixo do corte e prazos chegando.</Feat>
          </ul>
        </section>

        <section className="lp-steps" aria-labelledby="lp-como">
          <h2 id="lp-como" className="lp-h2">Como começar</h2>
          <ol>
            <li><b>Entre com Google.</b> Não precisa criar senha.</li>
            <li><b>Envie o histórico do SIGA</b> (PDF). Ele é lido no seu navegador.</li>
            <li><b>Pronto.</b> O que você mudar é salvo sozinho e aparece no celular e no computador.</li>
          </ol>
        </section>

        <section className="lp-safe card">
          <h2 className="lp-h2">Privacidade</h2>
          <p className="mut">Os PDFs do SIGA são lidos no seu aparelho e não são enviados. Só você acessa os dados da sua conta. Não guardamos CPF, endereço nem documentos.</p>
        </section>

      </main>
    </div>
  );
}

function Feat({ color, title, children }: { color: string; title: string; children: ReactNode }) {
  return (
    <li className="card">
      <span className="dot big-dot" style={{ background: color }} aria-hidden="true" />
      <h3>{title}</h3>
      <p className="sm mut">{children}</p>
    </li>
  );
}

function GoogleButton({ onClick }: { onClick: () => void }) {
  return (
    <button className="lp-google" onClick={onClick}>
      <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
        <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
        <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
        <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
        <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
      </svg>
      Entrar com Google
    </button>
  );
}

function Logo() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <path d="M4 20 H12 L18 8 H24" fill="none" stroke="var(--blue)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="4" cy="20" r="3.5" fill="var(--bg)" stroke="var(--blue)" strokeWidth="2.5" />
      <circle cx="24" cy="8" r="3.5" fill="var(--grn)" />
    </svg>
  );
}

/** Mapa de metrô ilustrativo: 12 períodos, alguns concluídos, um atual, ramal de optativas. */
function Metro() {
  // Linha em "S": 1–6 da esquerda para a direita, 7–12 de volta.
  const xs = [40, 92, 144, 196, 248, 300];
  const st = [...xs.map((x) => ({ x, y: 60 })), ...[...xs].reverse().map((x) => ({ x, y: 170 }))];
  const done = 3, now = 3; // índice da estação atual (4º período), ilustrativo
  return (
    <figure className="lp-metro">
      <svg viewBox="0 0 360 250" role="img" aria-label="Mapa de metrô com os 12 períodos do curso até a formatura">
        {/* ramal das optativas */}
        <path d="M248 60 V20 H330" fill="none" stroke="var(--amb)" strokeWidth="6" strokeLinecap="round" />
        <circle cx="330" cy="20" r="6" fill="var(--bg)" stroke="var(--amb)" strokeWidth="3" />
        <text x="290" y="12" className="lp-lbl">optativas</text>
        {/* linha principal */}
        <path d="M40 60 H300 Q340 60 340 115 Q340 170 300 170 H40" fill="none" stroke="var(--blue)" strokeWidth="8" strokeLinecap="round" />
        {/* trecho percorrido */}
        <path d={`M40 60 H${st[done].x}`} fill="none" stroke="var(--grn)" strokeWidth="8" strokeLinecap="round" />
        {/* chegada */}
        <path d="M40 170 V215" fill="none" stroke="var(--grn)" strokeWidth="8" strokeLinecap="round" />
        <circle cx="40" cy="222" r="11" fill="var(--grn)" />
        <text x="60" y="227" className="lp-lbl lp-strong">Formatura</text>
        {st.map((p, i) => (
          <g key={i}>
            {i === now && <circle cx={p.x} cy={p.y} r="16" className="lp-pulse" />}
            <circle cx={p.x} cy={p.y} r={i === now ? 10 : 7}
              fill={i < done ? 'var(--grn)' : i === now ? 'var(--blue)' : 'var(--bg)'}
              stroke={i < done ? 'var(--grn)' : 'var(--blue)'} strokeWidth="3" />
            <text x={p.x} y={i < 6 ? p.y + 28 : p.y - 18} textAnchor="middle" className="lp-lbl">{i + 1}º</text>
          </g>
        ))}
        <text x="196" y="110" textAnchor="middle" className="lp-lbl lp-strong">você está aqui</text>
      </svg>
    </figure>
  );
}
