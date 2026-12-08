# Revisão de segurança (07/12/2026)

## Corrigido nesta revisão

- **PDF malicioso:** pdf.js roda com `isEvalSupported: false`, sem fontes embutidas nem XFA
  (mitiga a CVE-2024-4367). O arquivo é recusado se passar de 25 MB, se não começar com `%PDF-`,
  se tiver mais de 200 páginas ou mais de 20 mil textos numa página. Textos são cortados em 500
  caracteres, e o documento é fechado mesmo quando dá erro. O tamanho é conferido antes de ler o
  arquivo para a memória.
- **Valores dos PDFs e do banco são sempre texto:** não há `dangerouslySetInnerHTML`, `innerHTML`
  nem `eval` no projeto. Há um teste que mostra que HTML num PDF continua sendo só texto.
- **Links:** edital e intercâmbio só viram link se forem `http(s)` (`safeUrl`). `javascript:` vindo de
  um backup importado não é mostrado. Os links abrem com `rel="noopener noreferrer"`.
- **.ics:** o texto escapa `\r` e caracteres de controle, para nenhum nome injetar linhas no
  calendário. Blocos sem dia não geram evento quebrado, e o nome do professor saiu das aulas
  (o link pode ser assinado por terceiros).
- **Cabeçalhos** (`vercel.json` e `vite preview`): CSP sem `unsafe-inline`/`unsafe-eval`,
  X-Content-Type-Options, Referrer-Policy, X-Frame-Options, Permissions-Policy e COOP.
  HSTS e `upgrade-insecure-requests` só no Vercel (HTTPS). No preview, por HTTP, o navegador
  ignoraria o HSTS e o upgrade quebraria o acesso pela rede.
- **Supabase:**
  - A migração `002` impede o app de gravar o próprio `calendar_token`, deixa a rotação como
    `security definer` com `search_path` vazio e tira de `anon` o acesso à tabela e à função.
  - A edge function ganhou limite por IP (30 pedidos em 10 min) e `referrer-policy: no-referrer`.
- **Backup:** a importação recusa arquivos acima de 10 MB.
- **`iniciar.bat`:** usa `npm ci` (versões exatas do lockfile) e o `preview`, não o servidor de
  desenvolvimento.
- **Service worker:** guarda só a lista explícita de arquivos do app. Nada de dados, PDFs, Supabase
  ou outros sites.

## Pendente, por risco

### Alto
1. **pdfjs-dist 3.11.174 (CVE-2024-4367, GHSA-wgrm-67xf-hhpq):** um PDF malicioso pode executar
   JavaScript. Está mitigado duas vezes (`isEvalSupported: false` e CSP sem `unsafe-eval`), mas a
   correção definitiva é a atualização maior do pdfjs-dist (≥ 4.2.67).
2. **Dados de teste no histórico do Git:** o histórico do SIGA em `rules.test.ts` diz ser fictício e
   está no primeiro commit, já enviado ao GitHub. Se tiver qualquer nota real: trocar por dados
   inventados, reescrever o histórico (`git filter-repo`) e forçar o push. Se o repositório for
   público, considere que já foi visto.

### Médio
3. **Servidor de desenvolvimento do Vite 5** (GHSA-4w7w-66w2-5vf9, launch-editor no Windows,
   esbuild GHSA-67mh-4wv8-2f99): só há risco com `npm run dev` rodando, e pior com `--host`.
   Use `npm run local`/`celular`. A correção é a versão maior do Vite.
4. **Supabase ainda não validado:** aplicar `001` e `002` num projeto de teste e conferir login,
   sincronização e "Gerar novo link". No painel, restringir as URLs de redirecionamento do login
   ao seu domínio.
5. **Link do calendário:** quem tiver o link vê aulas, rotina e datas de concursos. O token aparece
   nos registros do Google e do Supabase. Use "Gerar novo link" se ele vazar.

### Baixo
6. **vitest, tinypool e @vitest/mocker** (aparecem como "critical"): só afetam a hora dos testes, e
   o ataque exige controlar a configuração de mocks ou a interface do Vitest, que não é usada.
   Correção: vitest maior.
7. **canvas, @mapbox/node-pre-gyp, tar, glob e rimraf:** dependência opcional do pdfjs-dist 3
   para renderizar no Node. Não está instalada aqui e nunca vai para o navegador. Some com a
   atualização do pdfjs.
8. **Limite de pedidos da edge function é por instância:** um limite global precisa de gateway ou
   KV. Com um token de 122 bits, adivinhar é inviável; o risco é custo.
9. **Dados sem criptografia no aparelho** (localStorage e IndexedDB) e no arquivo de backup:
   proteja a conta do computador e guarde o backup em pasta privada.
10. **Google Fonts:** cada acesso revela o IP ao Google e obriga a CSP a liberar dois domínios.
    Hospedar a Figtree no próprio app resolve.
11. **CSP com `*.supabase.co`:** na publicação, troque pelo endereço do seu projeto.
12. **Nome do professor da turma escolhida** vai no estado sincronizado (protegido por RLS).
    Foi pedido pela aba Grade.
