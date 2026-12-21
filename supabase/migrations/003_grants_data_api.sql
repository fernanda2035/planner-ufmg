-- 003: permissões explícitas para a Data API.
-- Projetos novos do Supabase não dão mais acesso automático às tabelas do schema public.
-- Sem isto, a leitura falha ("permission denied") e o app fica em "sem conexão".
-- Mínimo necessário: o RLS da 001 continua limitando cada usuária à própria linha.

grant usage on schema public to authenticated, service_role;

-- App logado: lê o próprio estado e o token do calendário.
grant select on public.planner_state to authenticated;
-- Grava só estas colunas (o token continua só pelo banco, como na 002).
grant insert (user_id, state, ics, updated_at) on public.planner_state to authenticated;
grant update (user_id, state, ics, updated_at) on public.planner_state to authenticated;

-- Função do calendário (edge function com service role): só lê o .ics pelo token.
grant select on public.planner_state to service_role;

grant execute on function public.rotate_calendar_token() to authenticated;
