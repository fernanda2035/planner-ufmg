-- Um documento de estado por usuária (o mesmo formato do protótipo), com RLS.
create table if not exists public.planner_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  ics text,                                   -- calendário gerado pelo app a cada salvamento
  calendar_token uuid not null default gen_random_uuid(),
  updated_at timestamptz not null default now()
);

create unique index if not exists planner_state_calendar_token_idx on public.planner_state (calendar_token);

alter table public.planner_state enable row level security;

create policy "dona lê o próprio estado" on public.planner_state
  for select using (auth.uid() = user_id);
create policy "dona cria o próprio estado" on public.planner_state
  for insert with check (auth.uid() = user_id);
create policy "dona atualiza o próprio estado" on public.planner_state
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "dona apaga o próprio estado" on public.planner_state
  for delete using (auth.uid() = user_id);

-- Trocar o link secreto do calendário (o antigo para de funcionar na hora).
create or replace function public.rotate_calendar_token() returns uuid
language sql security invoker as $$
  update public.planner_state set calendar_token = gen_random_uuid()
  where user_id = auth.uid() returning calendar_token;
$$;
