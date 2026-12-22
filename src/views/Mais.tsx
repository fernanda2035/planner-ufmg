import type { Session } from '@supabase/supabase-js';
import { supabase } from '../storage';
import { Icon } from '../ui';
import { BackupImport, HistoryImport } from './Dados';
import { MORE_NAV } from './nav';
import type { P } from './types';

/** Tudo o que não cabe na barra de baixo, mais conta e dados. */
export default function Mais({ S, change, session, sync, login }: P & { session: Session | null; sync: string; login: () => void }) {
  return (
    <section className="page-narrow stack-lg">
      <ul className="menu" aria-label="Outras telas">
        {MORE_NAV.map((n) => (
          <li key={n.id}><a href={'#' + n.id} className="menu-item">
            <span className="menu-ico"><Icon name={n.icon} /></span>
            <span><b>{n.label}</b><span className="sm mut">{n.hint}</span></span>
            <Icon name="chevron" size={20} />
          </a></li>))}
      </ul>

      <div className="stack">
        <h2>Conta e dados</h2>
        <div className="card row between">
          <span className="row"><span className="menu-ico"><Icon name="user" /></span>
            <span><b>{session ? session.user.email : 'Neste aparelho'}</b><span className="sm mut" style={{ display: 'block' }}>{sync}</span></span></span>
          {supabase && (session
            ? <button className="sm" onClick={() => supabase!.auth.signOut()}>Sair</button>
            : <button className="pri sm" onClick={login}>Entrar com Google</button>)}
        </div>
        <HistoryImport change={change} />
        <BackupImport S={S} change={change} />
      </div>
    </section>
  );
}
