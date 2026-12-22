import { useState } from 'react';
import { applyHistory, normalize } from '../domain/state';
import { Card, download } from '../ui';
import type { P } from './types';

export function HistoryImport({ change }: Pick<P, 'change'>) {
  const [msg, setMsg] = useState('');
  return (
    <Card>
      <b>Atualizar com o histórico do SIGA</b>
      <p className="sm mut">O app lê só disciplinas, notas e NSG. Nenhum dado pessoal é guardado.</p>
      <input type="file" accept="application/pdf" aria-label="Escolher o PDF do histórico" onChange={async (e) => {
        const f = e.target.files?.[0]; if (!f) return;
        if (f.size > 25 * 1024 * 1024) { setMsg('Arquivo grande demais (máx. 25 MB).'); return; }
        setMsg('Lendo…');
        try {
          const { loadPdfJs } = await import('../pdf');
          const { parseHistPdf } = await import('../domain/parsers/historico');
          const H = await parseHistPdf(await loadPdfJs(), new Uint8Array(await f.arrayBuffer()));
          if (!H.at.length) { setMsg('Não encontrei disciplinas nesse PDF.'); return; }
          change((d) => applyHistory(d, H));
          setMsg(`${H.at.length} registros em ${[...new Set(H.at.map((a) => a.sem))].join(', ')}.`);
        } catch (err) { setMsg('Não consegui ler: ' + (err as Error).message); }
      }} />
      <p className="sm mut">{msg}</p>
    </Card>
  );
}

export function BackupImport({ S, change }: P) {
  const [msg, setMsg] = useState('');
  return (
    <Card>
      <b>Backup dos seus dados</b>
      <p className="sm mut">Os dados ficam neste navegador. Baixe um backup de vez em quando e guarde no Drive.</p>
      <button className="sm" onClick={() => download(`planner-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(S), 'application/json')}>Baixar backup</button>
      <p className="sm mut">Importar (do protótipo ou de um backup) substitui os dados deste app:</p>
      <input type="file" accept="application/json,.json" aria-label="Escolher arquivo de backup" onChange={async (e) => {
        const f = e.target.files?.[0]; if (!f) return;
        if (f.size > 10 * 1024 * 1024) { setMsg('Arquivo grande demais para um backup (máx. 10 MB).'); return; }
        try {
          const data = normalize(JSON.parse(await f.text()));
          if (!data.at.length) { setMsg('Esse arquivo não tem disciplinas.'); return; }
          change((d) => { Object.assign(d, data); });
          setMsg(`Importado: ${data.at.length} registros.`);
        } catch { setMsg('Arquivo inválido.'); }
      }} />
      <p className="sm mut">{msg}</p>
    </Card>
  );
}
