/** Abas do app, na ordem do menu. */
export const TAB_IDS = ['painel', 'materias', 'estudar', 'concursos', 'mais', 'grade', 'rotina', 'curriculo', 'plano', 'futuro', 'calendario'] as const;
export type Tab = (typeof TAB_IDS)[number];

/** Aba pelo hash; qualquer outra coisa (inclusive o retorno do login) cai no Painel. */
export const tabFromHash = (hash: string): Tab => {
  const h = hash.replace(/^#/, '');
  return (TAB_IDS as readonly string[]).includes(h) ? (h as Tab) : 'painel';
};

/**
 * Erro devolvido pelo login (Supabase/Google) no endereço, no hash ou na query:
 * `#error=access_denied&error_description=...`. null se não houver.
 */
export function authErrorFromUrl(href: string): { code: string; message: string } | null {
  const u = new URL(href);
  for (const p of [new URLSearchParams(u.hash.replace(/^#/, '')), u.searchParams]) {
    const code = p.get('error_code') || p.get('error');
    if (code) return { code, message: (p.get('error_description') || code).replace(/\+/g, ' ').slice(0, 300) };
  }
  return null;
}

/** Dica em português para os erros de login mais comuns. */
export function authHint(e: { code: string; message: string }): string {
  const t = (e.code + ' ' + e.message).toLowerCase();
  if (t.includes('provider is not enabled') || t.includes('unsupported provider')) return 'O login com Google não está ativado no Supabase (Authentication → Providers → Google).';
  if (t.includes('redirect') || t.includes('redirect_uri')) return 'Endereço de retorno não autorizado. No Google Cloud, o URI de redirecionamento deve ser https://SEU-PROJETO.supabase.co/auth/v1/callback; no Supabase, inclua este endereço do app em Authentication → URL Configuration.';
  if (t.includes('access_denied')) return 'O acesso foi negado ou cancelado na tela do Google. Se o app do Google Cloud está em modo de teste, seu e-mail precisa estar na lista de usuários de teste.';
  if (t.includes('server_error') || t.includes('unexpected_failure')) return 'O Supabase não conseguiu falar com o Google. Confira o Client ID e o Client Secret em Authentication → Providers → Google.';
  return 'Confira a configuração do Google no Supabase e no Google Cloud (docs/DEPLOY.md).';
}

/** O endereço é a volta do login (tokens no hash ou código na query), e não uma visita comum. */
export const isAuthReturn = (href: string): boolean => {
  const u = new URL(href);
  return new URLSearchParams(u.hash.replace(/^#/, '')).has('access_token') || u.searchParams.has('code');
};
