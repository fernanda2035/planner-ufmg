/**
 * Google Agenda pela API, direto do navegador.
 *
 * Permissão pedida: `calendar.app.created`, que só deixa o app mexer nas agendas que ELE criou.
 * As outras agendas da conta ficam fora de alcance.
 * O acesso do Google (provider_token) fica só na memória desta aba e vence em ~1h.
 */
import type { GEvent } from './domain/agenda';
import { TZ } from './domain/agenda';
import { supabase } from './storage';

export const GCAL_SCOPE = 'https://www.googleapis.com/auth/calendar.app.created';
const API = 'https://www.googleapis.com/calendar/v3';
const PENDING = 'gcal-pending'; // semestre a publicar depois de voltar do Google

let token: { v: string; exp: number } | null = null;

/** Guardado ao voltar do Google com a permissão de agenda (ver App). */
export function setGoogleToken(v: string) { token = { v, exp: Date.now() + 50 * 60 * 1000 }; }
export const hasGoogleToken = () => !!token && token.exp > Date.now();

export const pendingPublish = () => sessionStorage.getItem(PENDING);
export const clearPending = () => sessionStorage.removeItem(PENDING);

/** Vai ao Google pedir a permissão de agenda; ao voltar, a publicação continua sozinha. */
export function askCalendarAccess(sem: string) {
  sessionStorage.setItem(PENDING, sem);
  supabase?.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin, scopes: GCAL_SCOPE } });
}

export class GcalAuthError extends Error {}

async function call(path: string, init: RequestInit = {}, retry = 2): Promise<Response> {
  if (!hasGoogleToken()) throw new GcalAuthError('sem acesso');
  const r = await fetch(API + path, { ...init, headers: { Authorization: `Bearer ${token!.v}`, 'Content-Type': 'application/json', ...init.headers } });
  if (r.status === 401 || r.status === 403) {
    const body = await r.text();
    // 403 por cota é "rateLimitExceeded"; o resto é falta de permissão.
    if (r.status === 403 && /rateLimit|userRateLimit/.test(body) && retry > 0) { await wait(1500); return call(path, init, retry - 1); }
    token = null;
    throw new GcalAuthError(body);
  }
  if ((r.status === 429 || r.status >= 500) && retry > 0) { await wait(1500); return call(path, init, retry - 1); }
  return r;
}
const wait = (ms: number) => new Promise((res) => setTimeout(res, ms));

async function ok(r: Response) {
  if (!r.ok) throw new Error(`Google respondeu ${r.status}`);
  return r.status === 204 ? null : r.json();
}

/** Usa a agenda já criada para o semestre; se foi apagada no Google, cria outra. */
async function ensureCalendar(sem: string, gid?: string): Promise<string> {
  if (gid) {
    const r = await call(`/calendars/${encodeURIComponent(gid)}`);
    if (r.ok) return gid;
    if (r.status !== 404 && r.status !== 410) await ok(r);
  }
  const cal = await ok(await call('/calendars', { method: 'POST', body: JSON.stringify({ summary: `UFMG ${sem}`, timeZone: TZ, description: 'Criada pelo Planner UFMG' }) }));
  return cal.id as string;
}

/** Roda `fn` em todos os itens, poucos de cada vez (o Google limita requisições por segundo). */
async function pool<T>(items: T[], fn: (x: T) => Promise<unknown>, onDone: () => void, n = 4) {
  let k = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (k < items.length) { const x = items[k++]; await fn(x); onDone(); }
  }));
}

/**
 * Publica a agenda do semestre: cria (ou reaproveita) a agenda "UFMG <semestre>",
 * apaga os eventos antigos dela e põe os atuais. Devolve o id da agenda.
 */
export async function publishSemester(sem: string, gid: string | undefined, events: GEvent[], progress: (feito: number, total: number) => void): Promise<string> {
  const id = await ensureCalendar(sem, gid);
  const base = `/calendars/${encodeURIComponent(id)}/events`;
  const old: string[] = [];
  let page = '';
  do {
    const r = await ok(await call(`${base}?maxResults=2500&fields=items(id),nextPageToken${page ? '&pageToken=' + encodeURIComponent(page) : ''}`));
    old.push(...(r.items || []).map((x: { id: string }) => x.id));
    page = r.nextPageToken || '';
  } while (page);
  const total = old.length + events.length;
  let done = 0;
  const tick = () => progress(++done, total);
  progress(0, total);
  await pool(old, async (eid) => { const r = await call(`${base}/${encodeURIComponent(eid)}`, { method: 'DELETE' }); if (r.status !== 410 && r.status !== 404) await ok(r); }, tick);
  await pool(events, async (ev) => ok(await call(base, { method: 'POST', body: JSON.stringify(ev) })), tick);
  return id;
}
