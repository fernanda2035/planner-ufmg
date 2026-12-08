import { createClient, type SupabaseClient, type Session } from '@supabase/supabase-js';
import { buildIcs, hasCalendarContent, semestersWithDates } from './domain/ics';
import { normalize } from './domain/state';
import type { State } from './domain/types';

const KEY = 'planner-v1';
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** Sem as variáveis do Supabase o app funciona só neste aparelho. */
export const supabase: SupabaseClient | null = url && anon ? createClient(url, anon) : null;

export function loadLocal(): State | null {
  try { const raw = localStorage.getItem(KEY); return raw ? normalize(JSON.parse(raw)) : null; } catch { return null; }
}
export function saveLocal(S: State) {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* armazenamento cheio ou bloqueado */ }
}

export async function loadRemote(session: Session): Promise<{ state: State | null; token: string | null }> {
  if (!supabase) return { state: null, token: null };
  const { data } = await supabase.from('planner_state').select('state, calendar_token').eq('user_id', session.user.id).maybeSingle();
  return { state: data?.state ? normalize(data.state) : null, token: data?.calendar_token ?? null };
}

/** Grava estado + calendário gerado. Última gravação vence (o app compara `upd` ao carregar). */
export async function saveRemote(session: Session, S: State): Promise<string | null> {
  if (!supabase) return null;
  let ics: string | null = null;
  try { if (hasCalendarContent(S)) ics = buildIcs(S, semestersWithDates(S)); } catch { ics = null; }
  const { data, error } = await supabase.from('planner_state')
    .upsert({ user_id: session.user.id, state: S, ics, updated_at: new Date().toISOString() })
    .select('calendar_token').single();
  if (error) throw error;
  return data.calendar_token;
}

export async function rotateToken(): Promise<string | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('rotate_calendar_token');
  if (error) throw error;
  return data as string;
}

export const calendarUrl = (token: string) => `${url}/functions/v1/calendar?token=${token}`;
