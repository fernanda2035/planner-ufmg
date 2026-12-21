# Publicar com login e link do calendário

Tudo cabe nos planos gratuitos do Supabase e da Vercel.

## 1. Supabase (banco, login e função do calendário)
1. Crie um projeto em https://supabase.com.
2. **SQL Editor** → cole e rode, nesta ordem, `supabase/migrations/001_planner_state.sql`,
   `002_harden_calendar_token.sql` e `003_grants_data_api.sql`. Sem a 003, projetos novos
   do Supabase recusam a leitura ("permission denied") e o app não sincroniza.
3. **Authentication → Providers → Google**: ative e cole o Client ID e o Secret do Google Cloud
   (APIs e serviços → Credenciais → ID do cliente OAuth → Aplicativo da Web).
   Em "URIs de redirecionamento autorizados" use a URL de callback que o Supabase mostra.
4. **Authentication → URL Configuration**: em Site URL e Redirect URLs, coloque
   `http://localhost:5173` e, depois, a URL da Vercel.
5. Função do calendário (precisa da CLI: `npm i -g supabase`):
   ```bash
   supabase login
   supabase link --project-ref SEU-PROJETO
   supabase functions deploy calendar --no-verify-jwt
   ```
6. **Project Settings → API**: copie a URL e a `anon key` para um arquivo `.env`
   (modelo em `.env.example`). Nunca coloque a `service_role key` no front-end.

## 2. Vercel (site)
1. Importe o repositório do GitHub em https://vercel.com.
2. Framework: Vite. Variáveis de ambiente: `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
3. Depois do deploy, acrescente a URL da Vercel nas Redirect URLs do Supabase (passo 1.4).

## 3. Agenda do semestre no Google (botão "Criar no Google Agenda")
O site é um rascunho: grade e rotina só vão para o Google quando você publica.
O app pede a permissão `calendar.app.created`, que só alcança as agendas criadas por ele.

No Google Cloud (projeto do login):
1. **APIs e serviços → Biblioteca**: ative a **Google Calendar API**.
2. **Tela de permissão OAuth → Acesso a dados → Adicionar escopos**: inclua
   `https://www.googleapis.com/auth/calendar.app.created`.
3. App em modo **Teste**: em **Público-alvo → Usuários de teste**, inclua o seu e-mail.
4. A CSP já libera `https://www.googleapis.com` (vercel.json e vite.config.ts).

No app: aba **Calendário** → datas do semestre → **Criar no Google Agenda**.
Depois de mudar a grade, **Atualizar no Google Agenda** troca os eventos da agenda "UFMG <semestre>".
Editar eventos direto nessa agenda do Google não adianta: a próxima atualização sobrescreve.

## 4. Google Agenda por link (alternativa)
Não use junto com a agenda acima: duplica os eventos. O link mostra a última versão publicada.
1. No app, aba **Calendário**: preencha início e fim do semestre.
2. Copie o link e, no Google Agenda (computador): **Outras agendas → + → Do URL**.
3. O Google atualiza a assinatura a cada algumas horas. Se o link vazar, use **Gerar novo link**.

## No celular
Abra o site no Chrome → menu → **Adicionar à tela inicial**.
