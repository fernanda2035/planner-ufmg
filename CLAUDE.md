# Planner UFMG — guia para o Claude Code

App pessoal de planejamento de curso e carreira para uma estudante de Engenharia de Sistemas da UFMG
(versão curricular N-20242, noturno) que mira o concurso de Perito Criminal (Informática).
Interface em português do Brasil, pensada para celular primeiro.

## Comandos
- `npm run dev` — servidor de desenvolvimento (http://localhost:5173), sem service worker
- `npm run local` — build + preview na porta 5173 (o que o `iniciar.bat` usa; instalável e offline)
- `npm run celular` — o mesmo, aberto na rede Wi-Fi (ver docs/CELULAR.md)
- `npm test` — testes do domínio (Vitest). Rode sempre depois de mexer em `src/domain`.
- `npm run typecheck` / `npm run build`

## Arquitetura
- `src/domain/` — regras puras, sem React. **Toda regra acadêmica mora aqui e tem teste.**
  - `curriculum.ts` carrega `src/data/curriculo-N-20242.json` (disciplinas, grupos, pré-requisitos).
  - `rules.ts` integralização, NSG, notas/parciais, pré-requisitos, regra de distância de períodos,
    análise de grade, deslocamento, rotina, projeção até a formatura.
  - `ics.ts` calendário iCalendar; `state.ts` histórico do SIGA e normalização do estado.
  - `fluxo.ts` fluxograma (situação de cada obrigatória, o que pede e o que destrava).
  - `magico.ts` modo mágico da Grade (busca limitada das melhores combinações de turmas).
  - `estudo.ts` cronômetro de estudos (assuntos, sessões, semana, dias seguidos).
  - `prazos.ts` provas e entregas com data (Início, lembretes no Google Agenda e no `.ics`).
  - `edital.ts` edital verticalizado do Perito PCMG (`src/data/edital-pcmg-perito-2024.json`, Anexo I do
    Edital 03/2024), revisões 1/7/30 dias (só lembrete), questões feitas/certas e "o que estudar agora".
  - `share.ts` grade compartilhável: a semana vai no próprio link (`#ver=…`), só código,
    turma e horário; o link recebido é validado (é texto de terceiros).
  - `parsers/` leitura dos PDFs do SIGA (mapa de ofertas e histórico) com pdf.js.
- `src/App.tsx` — casca: login, sincronização e navegação (barra de baixo no celular, lateral no
  computador; abas pelo hash da URL). Cada aba fica em `src/views/` (menus em `views/nav.ts`).
  `src/ui.tsx` — peças visuais compartilhadas (cartão, anel, ícones SVG, mascote `Trem`).
  `src/storage.ts` — localStorage + Supabase.
- `supabase/` — tabela `planner_state` (um JSON por usuária, com RLS) e a função `calendar`
  que serve o `.ics` pelo token secreto para o Google Agenda assinar por link.

## Regras acadêmicas (não mudar sem teste)
- Integralização: 3.600h = obrigatórias 2.460h (grupo 3) + estágio 165h (grupo 4)
  + optativas 675h (grupos 9, 10, 11, 12, 13, 14, 15, 18, cada um limitado ao seu máximo)
  + Formação Complementar Aberta 300h (grupo 16). Disciplina aprovada conta uma vez.
- NSG (fórmula oficial do histórico): Σ(nota × créditos) ÷ Σ créditos do semestre.
  Fora: trancadas, dispensadas e registros a posteriori (aproveitamentos sem nota).
  Reprovação por infrequência ENTRA com a nota lançada. Créditos = CH/15.
- Vidas: semestre com NSG abaixo do corte (padrão 50) consome uma vida. O total é configurável.
- Matrícula: 180h a 420h por semestre (acima só com autorização do coordenador).
- Distância: a obrigatória mais avançada não pode estar mais de N períodos (padrão 3)
  à frente da obrigatória pendente mais antiga.
- Parciais: se os valores não somam 100, converte para a escala de 100; sem valores, média simples.
- Presença: limite de faltas = 25% da CH, contado em encontros.

## Privacidade e segurança (obrigatório)
- Nunca salvar CPF, RG, título de eleitor, filiação, data de nascimento nem endereço.
  O parser do histórico extrai só semestres, disciplinas, notas e NSG.
- PDFs do SIGA e planilhas nunca vão para o repositório (`.gitignore` já bloqueia `*.pdf`, `*.xlsx`).
  Os mapas de oferta são de uso restrito: leitura só no navegador, guardados só no aparelho.
- Testes usam dados fictícios. Não colocar notas reais em testes, seeds ou commits.
- Toda tabela no Supabase com RLS por `auth.uid()`. A service role key só na edge function.
- O token do calendário é um segredo; o `.ics` não leva notas nem dados pessoais.
- Valores vindos de PDFs ou do banco são texto: nunca usar `dangerouslySetInnerHTML`.

## Estilo
- Mapa de metrô: 12 períodos como estações. Cores: azul obrigatórias, âmbar optativas,
  verde complementar/aprovado, vermelho alerta. Fonte Figtree. Alvos de toque de 44px.
- Visual inspirado em Nubank/Duolingo: cartões sem borda com sombra, botões "gordinhos"
  (sombra sólida embaixo), números grandes, telas vazias com o trenzinho. Tema segue o celular.
- Textos curtos, em português, sem jargão. Datas no formato brasileiro.
