import { useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { agendaCount, agendaHash, googleEvents, semesterReady } from '../domain/agenda';
import type { State } from '../domain/types';
import { GcalAuthError, askCalendarAccess, clearPending, hasGoogleToken, pendingPublish, publishSemester } from '../gcal';
import { saveIcs } from '../storage';

type P = { S: State; change: (fn: (d: State) => void) => void; session: Session | null; sem: string; setSem: (s: string) => void };

const when = (t: number) => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/**
 * Publicar o semestre no Google Agenda. Até clicar aqui, tudo no site é simulação.
 */
export default function Publicar({ S, change, session, sem, setSem }: P) {
  const [busy, setBusy] = useState<{ d: number; t: number } | null>(null);
  const [msgFor, setMsgFor] = useState(sem);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; auth?: boolean } | null>(null);

  if (msgFor !== sem) { setMsgFor(sem); setMsg(null); } // trocou de semestre: some a mensagem antiga
  const events = useMemo(() => googleEvents(S, sem), [S, sem]);
  const n = useMemo(() => agendaCount(S, sem), [S, sem]);
  const notReady = semesterReady(S, sem);
  const pub = S.cal[sem]?.pub;
  const changed = !pub || agendaHash(events) !== pub.h;

  async function publish(target: string) {
    if (!hasGoogleToken()) { askCalendarAccess(target); return; } // volta do Google e continua sozinho
    const ev = googleEvents(S, target);
    setMsg(null); setBusy({ d: 0, t: 0 });
    try {
      const gid = await publishSemester(target, S.cal[target]?.gid, ev, (d, t) => setBusy({ d, t }));
      change((x) => { x.cal[target] = { ...x.cal[target], gid, pub: { h: agendaHash(ev), at: Date.now() } }; });
      if (session) saveIcs(session, S).catch(() => { /* o link é secundário */ });
      setMsg({ ok: true, text: `Pronto: a agenda “UFMG ${target}” está no seu Google Agenda.` });
    } catch (e) {
      if (e instanceof GcalAuthError) setMsg({ ok: false, auth: true, text: 'O Google não deu acesso à agenda. Clique em “Dar permissão” e, na tela do Google, deixe marcada a opção de agenda.' });
      else setMsg({ ok: false, text: 'Não deu para falar com o Google Agenda agora. Confira a internet e tente de novo. Nada foi perdido.' });
    } finally { setBusy(null); }
  }

  // Voltando do Google com a permissão: continua a publicação pedida.
  useEffect(() => {
    const p = pendingPublish();
    if (!p) return;
    clearPending();
    if (hasGoogleToken()) { setSem(p); publish(p); }
    else setMsg({ ok: false, auth: true, text: 'A permissão de agenda não chegou. Tente de novo e, na tela do Google, deixe marcada a opção de agenda.' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!session) return <div className="alert warn">Entre com Google para criar a agenda do semestre.</div>;

  return (
    <div className="card stack">
      <b>Agenda do semestre no Google</b>
      <p className="sm mut" style={{ margin: 0 }}>Mexa à vontade na grade e na rotina: o Google Agenda só muda quando você clicar em publicar.</p>

      {notReady
        ? <p className="alert warn sm" style={{ margin: 0 }}>{notReady}</p>
        : <>
            <p className="sm" style={{ margin: 0 }}>Vai criar a agenda <b>“UFMG {sem}”</b> com {n.semanais} {n.semanais === 1 ? 'evento semanal' : 'eventos semanais'} (aulas e rotina) e {n.dias} {n.dias === 1 ? 'data' : 'datas'} (provas, entregas e concursos), de {fmt(S.cal[sem].ini!)} a {fmt(S.cal[sem].fim!)}.</p>
            <p className="sm" style={{ margin: 0 }}>
              {!pub ? <span className="chip">Ainda não está no Google</span>
                : changed ? <span className="chip chip-warn">Há mudanças desde {when(pub.at)}</span>
                : <span className="chip chip-ok">Publicada em {when(pub.at)}, em dia</span>}
            </p>
          </>}

      <div className="stack lemb">
        <b className="sm">Lembretes de provas, entregas e concursos</b>
        <label className="row sm">Na véspera às
          <input type="time" value={S.cfg.lv} aria-label="Hora do lembrete na véspera" onChange={(e) => change((d) => { d.cfg.lv = e.target.value; })} />
          {S.cfg.lv && <button className="sm" onClick={() => change((d) => { d.cfg.lv = ''; })}>Sem lembrete</button>}</label>
        <label className="row sm"><input type="checkbox" checked={S.cfg.ld} onChange={(e) => change((d) => { d.cfg.ld = e.target.checked; })} />No dia da prova com horário, às 7h (ou 1h antes, se for cedo)</label>
        <p className="sm mut" style={{ margin: 0 }}>Quem avisa no celular é o app do Google Agenda (com notificações ligadas). Mudou provas ou lembretes? Atualize a agenda.</p>
      </div>

      {busy && (
        <div aria-live="polite">
          <div className="progress"><i style={{ width: busy.t ? `${Math.round((busy.d / busy.t) * 100)}%` : '5%' }} /></div>
          <p className="sm mut" style={{ margin: '4px 0 0' }}>Enviando {busy.d} de {busy.t || '…'}</p>
        </div>)}
      {msg && <p className={'alert sm' + (msg.ok ? ' ok' : '')} role="status" style={{ margin: 0 }}>{msg.text}</p>}

      <div className="row">
        <button className="pri" disabled={!!notReady || !!busy || (!!pub && !changed)} onClick={() => publish(sem)}>
          {pub ? 'Atualizar no Google Agenda' : 'Criar no Google Agenda'}
        </button>
        {msg?.auth && <button onClick={() => askCalendarAccess(sem)}>Dar permissão</button>}
        {pub && <a className="sm" href="https://calendar.google.com/" target="_blank" rel="noopener noreferrer">Abrir o Google Agenda</a>}
      </div>
      <p className="sm mut" style={{ margin: 0 }}>Na primeira vez o Google pede permissão. O app só consegue mexer nas agendas que ele mesmo criou, não nas suas outras agendas. Atualizar troca os eventos da agenda “UFMG {sem}” pelos da grade atual.</p>
    </div>
  );
}

const fmt = (d: string) => d.split('-').reverse().join('/');
