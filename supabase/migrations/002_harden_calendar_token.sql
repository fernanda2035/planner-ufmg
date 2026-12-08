-- 002: endurece o link secreto do calendário.
-- Antes, o próprio app podia gravar qualquer valor em calendar_token (por exemplo um
-- token fraco). Agora só o banco gera o token: na criação (default) e na rotação.
-- Aplique primeiro num projeto de teste e confira login, sincronização e "Gerar novo link".

-- Ninguém sem login mexe na tabela (o RLS já bloqueava; isto é defesa extra).
revoke all on public.planner_state from anon;

-- Quem está logada grava só estas colunas; calendar_token fica de fora.
-- (user_id entra no UPDATE porque o upsert do PostgREST repete a chave; o RLS impede trocar de dona.)
revoke insert, update on public.planner_state from authenticated;
grant insert (user_id, state, ics, updated_at) on public.planner_state to authenticated;
grant update (user_id, state, ics, updated_at) on public.planner_state to authenticated;

-- Rotação: roda com permissão do dono da função, mas só na linha de quem chamou.
create or replace function public.rotate_calendar_token() returns uuid
language sql security definer set search_path = '' as $$
  update public.planner_state set calendar_token = gen_random_uuid()
  where user_id = auth.uid() returning calendar_token;
$$;
revoke execute on function public.rotate_calendar_token() from public, anon;
grant execute on function public.rotate_calendar_token() to authenticated;
