// GET /functions/v1/calendar?token=<uuid>
// Entrega o .ics da dona do token para o Google Agenda assinar por link.
// O token é um segredo: quem tiver o link vê as aulas e a rotina (sem notas nem dados pessoais).
import { createClient } from 'npm:@supabase/supabase-js@2';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Limite simples por IP (por instância da função): freia quem tenta adivinhar tokens.
// O Google Agenda busca o link poucas vezes por dia, então 30 pedidos em 10 minutos sobra.
// Não substitui um limite no gateway, mas sem ele cada tentativa custava só uma consulta.
const WINDOW_MS = 10 * 60_000, MAX_HITS = 30;
const hits = new Map<string, { n: number; t: number }>();
function limited(ip: string): boolean {
  const now = Date.now(), h = hits.get(ip);
  if (!h || now - h.t > WINDOW_MS) {
    if (hits.size > 5000) for (const [k, v] of hits) if (now - v.t > WINDOW_MS) hits.delete(k);
    hits.set(ip, { n: 1, t: now });
    return false;
  }
  return ++h.n > MAX_HITS;
}

Deno.serve(async (req) => {
  if (req.method !== 'GET') return new Response('Method not allowed', { status: 405 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'desconhecido';
  if (limited(ip)) return new Response('Too many requests', { status: 429, headers: { 'retry-after': '600' } });
  const url = new URL(req.url);
  const token = (url.searchParams.get('token') ?? '').replace(/\.ics$/, '');
  if (!UUID.test(token)) return new Response('Not found', { status: 404 });

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });
  const { data, error } = await sb.from('planner_state').select('ics').eq('calendar_token', token).maybeSingle();
  if (error || !data?.ics) return new Response('Not found', { status: 404 });

  return new Response(data.ics, {
    headers: {
      'content-type': 'text/calendar; charset=utf-8',
      'content-disposition': 'inline; filename="ufmg.ics"',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer',
    },
  });
});
