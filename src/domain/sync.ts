/**
 * Sincronização entre o aparelho e a conta. Regra: a versão mais recente (`upd`) vence.
 *
 * - Conta vazia: o aparelho sobe o que tem.
 * - Conta mais nova: o aparelho adota a versão da conta.
 * - Aparelho mais novo (editou sem internet, ou fechou a aba antes de enviar): sobe.
 * - Iguais: nada a fazer.
 */
export type SyncAction = 'push' | 'pull' | 'none';

export function reconcile(localUpd: number, remoteUpd: number | null): SyncAction {
  if (remoteUpd == null) return 'push';
  if (remoteUpd > localUpd) return 'pull';
  if (localUpd > remoteUpd) return 'push';
  return 'none';
}

export const OFFLINE_MSG = 'Sem conexão: salvo neste aparelho, envia quando voltar';

/**
 * Texto do status quando a sincronização falha. "Sem conexão" só quando é mesmo a rede;
 * com internet, mostra o motivo (por exemplo "permission denied" por falta de permissão no banco).
 */
export function syncErrorText(online: boolean, err: unknown): string {
  if (!online) return OFFLINE_MSG;
  let msg = '';
  if (typeof err === 'string') msg = err;
  else if (err && typeof err === 'object' && typeof (err as { message?: unknown }).message === 'string') msg = (err as { message: string }).message;
  msg = msg.trim();
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(msg)) return OFFLINE_MSG;
  return msg ? `Não sincronizou (${msg}). Salvo neste aparelho.` : 'Não sincronizou. Salvo neste aparelho.';
}

/** Tipo do status, para o indicador compacto do topo (bolinha colorida). */
export type SyncKind = 'ok' | 'busy' | 'local' | 'off' | 'err';
export function syncKind(text: string): SyncKind {
  if (text.startsWith('Sincronizado')) return 'ok';
  if (text.startsWith('Sincronizando')) return 'busy';
  if (text === OFFLINE_MSG) return 'off';
  if (text.startsWith('Salvando neste aparelho') || text.startsWith('Entre para')) return 'local';
  return 'err';
}
