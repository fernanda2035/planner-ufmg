import { useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { emptyState, type State } from './domain/types';
import { reconcile, syncErrorText, syncKind, type SyncKind } from './domain/sync';
import { authErrorFromUrl, authHint, isAuthReturn, tabFromHash, type Tab } from './domain/url';
import { pendingPublish, setGoogleToken } from './gcal';
import { loadLocal, loadRemote, saveLocal, saveRemote, supabase } from './storage';
import { Icon } from './ui';
import Landing from './views/Landing';
import Semana from './views/Semana';
import Painel from './views/Painel';
import Materias from './views/Materias';
import Estudar from './views/Estudar';
import Grade from './views/Grade';
import Rotina from './views/Rotina';
import Curriculo from './views/Curriculo';
import Plano from './views/Plano';
import Concursos from './views/Concursos';
import Futuro from './views/Futuro';
import Calendario from './views/Calendario';
import Mais from './views/Mais';
import { MAIN_NAV, MORE_NAV, labelOf } from './views/nav';

// Lido antes de o Supabase limpar o endereço: esta carga é a volta do login?
const AUTH_RETURN = isAuthReturn(location.href);
let authHandled = false;

const SYNC_SHORT: Record<SyncKind, string> = { ok: 'Salvo', busy: 'Salvando…', local: 'Neste aparelho', off: 'Sem internet', err: 'Erro' };

export default function App() {
  const [S, setS] = useState<State>(() => loadLocal() ?? emptyState());
  const [tab, setTab] = useState<Tab>(() => tabFromHash(location.hash));
  // Erro devolvido pelo login do Google/Supabase: mostra e limpa o endereço.
  const [authErr] = useState(() => authErrorFromUrl(location.href));
  useEffect(() => { if (authErr) history.replaceState(null, '', location.pathname + '#painel'); }, [authErr]);
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(!supabase); // sem Supabase não há login a esperar
  const [token, setToken] = useState<string | null>(null);
  const [sync, setSync] = useState(supabase ? 'Entre para sincronizar' : 'Salvando neste aparelho');
  const timer = useRef<number>();

  // login e carga da conta
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setAuthReady(true); });
    const { data } = supabase.auth.onAuthStateChange((e, s) => {
      setSession(s);
      // Só na volta do login (não a cada troca de aba): vai para o Painel, ou para o Calendário
      // se a ida ao Google foi para dar permissão de agenda.
      if (s && AUTH_RETURN && !authHandled && (e === 'SIGNED_IN' || e === 'INITIAL_SESSION')) {
        authHandled = true;
        const to: Tab = pendingPublish() ? 'calendario' : 'painel';
        if (to === 'calendario' && s.provider_token) setGoogleToken(s.provider_token);
        history.replaceState(null, '', location.pathname + '#' + to); setTab(to);
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);
  // Sincronização: a versão mais recente vence (domain/sync.ts).
  const SRef = useRef(S); SRef.current = S;
  const pending = useRef(false); // há alteração que ainda não chegou à conta
  // Com internet, mostra o motivo real da falha; "sem conexão" só quando é a rede.
  const fail = (err: unknown) => { pending.current = true; setSync(syncErrorText(navigator.onLine, err)); };
  const push = (s: Session) => {
    clearTimeout(timer.current);
    pending.current = false;
    setSync('Sincronizando…');
    return saveRemote(s, SRef.current)
      .then((t) => { if (t) setToken(t); setSync('Sincronizado na sua conta'); })
      .catch(fail);
  };
  const syncNow = async (s: Session) => {
    try {
      const { state, token } = await loadRemote(s);
      if (token) setToken(token);
      const action = reconcile(SRef.current.upd, state ? state.upd : null);
      if (action === 'pull' && state) { SRef.current = state; setS(state); saveLocal(state); setSync('Sincronizado na sua conta'); }
      else if (action === 'push') await push(s);
      else setSync('Sincronizado na sua conta');
    } catch (err) { fail(err); }
  };
  useEffect(() => {
    if (!session) return;
    syncNow(session); // ao entrar: sobe o que estava no aparelho ou baixa o da conta
    // Ao sair da aba, envia na hora o que estiver pendente; ao voltar, confere a conta
    // (outro aparelho pode ter mudado algo). Ao reconectar, tenta de novo.
    const onVis = () => {
      if (document.visibilityState === 'hidden') { if (pending.current) push(session); }
      else syncNow(session);
    };
    const onOnline = () => syncNow(session);
    document.addEventListener('visibilitychange', onVis);
    addEventListener('online', onOnline);
    return () => { document.removeEventListener('visibilitychange', onVis); removeEventListener('online', onOnline); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);
  useEffect(() => { const f = () => setTab(tabFromHash(location.hash)); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);

  /** Toda alteração passa por aqui: copia, altera, salva no aparelho e (com atraso) na conta. */
  const change = (fn: (draft: State) => void) => {
    const next = structuredClone(S);
    fn(next);
    next.upd = Date.now();
    SRef.current = next;
    setS(next);
    saveLocal(next);
    if (session) {
      clearTimeout(timer.current);
      pending.current = true;
      setSync('Sincronizando…');
      timer.current = window.setTimeout(() => push(session), 900);
    }
  };

  const authAlert = authErr && <div className="alert" role="alert"><b>Não deu para entrar com Google.</b> {authHint(authErr)}<div className="sm mut">Mensagem do servidor: {authErr.message}</div></div>;
  if (!authReady) return <div className="boot mut" aria-busy="true">Carregando…</div>;
  // Site com conta e ninguém logado: página inicial. (Sem Supabase, o app abre direto, salvando no aparelho.)
  if (supabase && !session) return <Landing onLogin={login} error={authAlert} />;

  const kind = syncKind(sync);
  const isMore = MORE_NAV.some((n) => n.id === tab);
  return (
    <div className="shell">
      <aside className="side" aria-label="Menu">
        <a href="#painel" className="brand"><Logo /> Planner</a>
        <nav className="side-nav">{[...MAIN_NAV.filter((n) => n.id !== 'mais'), ...MORE_NAV].map((n) => (
          <a key={n.id} href={'#' + n.id} className={tab === n.id ? 'on' : ''} aria-current={tab === n.id ? 'page' : undefined}><Icon name={n.icon} />{n.label}</a>))}
          <a href="#mais" className={tab === 'mais' ? 'on' : ''} aria-current={tab === 'mais' ? 'page' : undefined}><Icon name="user" />Conta e dados</a>
        </nav>
      </aside>
      <div className="content">
        <header className="topbar">
          {isMore ? <a href="#mais" className="back" aria-label="Voltar para Mais"><Icon name="back" /></a> : <span className="brand brand-m"><Logo /></span>}
          <h1>{tab === 'painel' ? 'Oi! 👋' : labelOf(tab)}</h1>
          <a href="#mais" className={'syncdot ' + kind} title={sync}><i aria-hidden="true" /><span className="sr">{sync}</span><span className="syncdot-t">{SYNC_SHORT[kind]}</span></a>
        </header>
        <main id="conteudo">
          {tab === 'painel' && <><Semana S={S} /><Painel S={S} change={change} /></>}
          {tab === 'materias' && <Materias S={S} change={change} />}
          {tab === 'estudar' && <Estudar />}
          {tab === 'grade' && <Grade S={S} change={change} />}
          {tab === 'rotina' && <Rotina S={S} change={change} />}
          {tab === 'curriculo' && <Curriculo S={S} change={change} />}
          {tab === 'plano' && <Plano S={S} change={change} />}
          {tab === 'concursos' && <Concursos S={S} change={change} />}
          {tab === 'futuro' && <Futuro S={S} change={change} />}
          {tab === 'calendario' && <Calendario S={S} change={change} token={token} setToken={setToken} session={session} />}
          {tab === 'mais' && <Mais S={S} change={change} session={session} sync={sync} login={login} />}
        </main>
      </div>
      <nav className="tabbar" aria-label="Navegação principal">{MAIN_NAV.map((n) => {
        const on = tab === n.id || (n.id === 'mais' && isMore);
        return <a key={n.id} href={'#' + n.id} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined}><Icon name={n.icon} /><span>{n.label}</span></a>;
      })}</nav>
    </div>
  );
}

/** Volta para a raiz do site; ao voltar logada, o app abre no Painel. */
function login() {
  supabase?.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin, queryParams: { prompt: 'select_account' } } });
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
