import { useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { semesterReady, ymd } from '../domain/agenda';
import { buildIcs } from '../domain/ics';
import { currentSem } from '../domain/routine';
import { allSemesters, semItems } from '../domain/rules';
import { pendingPublish } from '../gcal';
import { calendarUrl, rotateToken, supabase } from '../storage';
import { Card, download } from '../ui';
import AulasSemestre from './AulasSemestre';
import Publicar from './Publicar';
import type { P } from './types';

export default function Calendario({ S, change, token, setToken, session }: P & { token: string | null; setToken: (t: string) => void; session: Session | null }) {
  const [copied, setCopied] = useState(false);
  // Um semestre escolhido vale para a lista de aulas, o arquivo e o Google.
  const today = ymd(new Date());
  const [sem, setSem] = useState(() => pendingPublish()
    ?? allSemesters(S, ['2027/1']).find((s) => S.cal[s]?.fim && S.cal[s].fim! >= today && !semesterReady(S, s))
    ?? currentSem(S));
  const sems = [...new Set([...allSemesters(S, ['2027/1']), sem])].filter((s) => /\d{4}\/\d/.test(s));
  const ready = !!S.cal[sem]?.ini && !!S.cal[sem]?.fim;
  return (
    <section className="stack" style={{ maxWidth: 720 }}>
      <h2>Google Agenda</h2>
      <p className="mut">Defina início e fim de cada semestre. Depois, com a grade pronta, crie a agenda do semestre no Google. Até lá, o que você muda aqui é só simulação.</p>
      <Card>{sems.map((s) => (
        <div key={s} className="row"><b style={{ width: 70 }}>{s}</b>
          <label className="row sm">Início <input type="date" defaultValue={S.cal[s]?.ini ?? ''} onChange={(e) => change((d) => { d.cal[s] = { ...d.cal[s], ini: e.target.value }; })} /></label>
          <label className="row sm">Fim <input type="date" defaultValue={S.cal[s]?.fim ?? ''} onChange={(e) => change((d) => { d.cal[s] = { ...d.cal[s], fim: e.target.value }; })} /></label>
          <span className="mut sm">{semItems(S, s).length} matérias</span></div>))}</Card>
      <label className="row"><b>Semestre</b>
        <select value={sem} onChange={(e) => setSem(e.target.value)}>{sems.map((s) => <option key={s}>{s}</option>)}</select>
      </label>
      <AulasSemestre S={S} sem={sem} />
      {supabase && <Publicar S={S} change={change} session={session} sem={sem} setSem={setSem} />}
      {supabase && <h3>Outras formas</h3>}
      {supabase && <p className="sm mut">Use uma só: o arquivo ou o link junto com a agenda acima duplica os eventos no Google.</p>}
      <Card>
        <b>Baixar o calendário de {sem}</b>
        <p className="sm mut">Arquivo .ics com as aulas acima, a rotina, as tarefas e as datas de concurso. Abre no Google Agenda, no Outlook e no celular. No Google Agenda (computador): Configurações → Importar e exportar → Importar. Se mudar a grade, apague os eventos antigos e importe de novo.</p>
        {!ready && <p className="sm alert warn">Preencha início e fim de {sem} para baixar.</p>}
        <button className="pri sm" disabled={!ready} onClick={() => download(`ufmg-${sem.replace('/', '-')}.ics`, buildIcs(S, sem), 'text/calendar')}>Baixar {sem} (.ics)</button>
      </Card>
      {!supabase && <p className="sm mut">O link de assinatura automática precisa de um servidor (Supabase, ver docs/DEPLOY.md). Rodando só no seu PC, use o arquivo acima.</p>}
      {token && (
        <Card>
          <p className="sm">Seu link secreto. Quem tiver o link vê suas aulas e sua rotina.</p>
          <code className="link">{calendarUrl(token)}</code>
          <div className="row">
            <button className="pri sm" onClick={() => navigator.clipboard.writeText(calendarUrl(token)).then(() => setCopied(true))}>{copied ? 'Copiado' : 'Copiar link'}</button>
            <button className="sm" onClick={() => rotateToken().then((t) => t && setToken(t))}>Gerar novo link</button>
          </div>
          <ol className="sm"><li>No Google Agenda (computador): Outras agendas → + → Do URL.</li><li>Cole o link e adicione. O link mostra a última versão publicada; o Google atualiza a cada algumas horas.</li></ol>
        </Card>)}
    </section>
  );
}
