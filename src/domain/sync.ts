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
