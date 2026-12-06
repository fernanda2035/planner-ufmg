// GET /functions/v1/calendar?token=<uuid>
// Entrega o .ics da dona do token para o Google Agenda assinar por link.
// O token é um segredo: quem tiver o link vê as aulas e a rotina (sem notas nem dados pessoais).
import { createClient } from 'npm:@supabase/supabase-js@2';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method !== 'GET') return new Response('Method not allowed', { status: 405 });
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
    },
  });
});
