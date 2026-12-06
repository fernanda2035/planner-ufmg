# Prompts para o Claude Code

Use um por vez, na ordem. Abra o Claude Code na pasta do projeto: ele lê o `CLAUDE.md` sozinho.
Depois de cada etapa: `npm test`, `npm run build` e um commit.

## 1. Grade com o mapa de ofertas
```
Crie a aba "Grade" (#grade). Permita escolher o semestre e enviar vários PDFs do
"Mapa de oferta por departamento" do SIGA, lidos no navegador com parseOfferPdf
(src/domain/parsers/oferta.ts) e loadPdfJs, com barra de progresso por página.
Guarde as turmas só no IndexedDB do aparelho (uso restrito, nunca no Supabase).
Busca por código ou nome sem acento, filtros "do meu currículo", "ainda não aprovadas"
e "a partir das 17h". Sem busca, mostre obrigatórias já liberadas e optativas ★ perícia.
Adicionar/trocar turma grava tu, h, pr, campus (guessCampus) e ref no Attempt.
Quadro semanal Seg–Sáb com blocos coloridos por grupo e choques em vermelho, e a lista de
alertas de analyse(). Opção "tenho autorização do coordenador" com novo limite.
Escreva testes para qualquer função nova de domínio.
```

## 2. Rotina e semana completa
```
Crie a aba "Rotina" (#rotina): editor de RoutineBlock (nome, tipo, dias, início, fim,
local; pode passar da meia-noite), quadro Seg–Dom com aulas e rotina (rotina em tom claro
com borda colorida), e a conta de weekLoad() com barra empilhada das 168h.
Parâmetros editáveis: sono, estudo extra por hora de aula e tempos de deslocamento.
```

## 3. Simulador de NSG
```
No Painel, dentro do card de Vidas, crie o simulador do semestre em curso: para cada
disciplina "cursando", um campo de nota esperada (Attempt.prev), preenchido com a média
atual das parciais. Mostre o NSG projetado e a média necessária nas disciplinas sem nota
para ficar no corte. Coloque a conta numa função pura em rules.ts, com teste.
```

## 4. Módulo Concursos
```
Crie a aba "Concursos" com tabela concursos no Supabase (RLS por usuária): órgão, cargo,
banca, UF, status (autorizado, edital aberto, inscrita, prova feita, resultado), datas
(inscrição, isenção CadÚnico, prova, resultado), treineira sim/não, nota por disciplina,
nota de corte e posição. Gráfico de evolução por disciplina ao longo das provas.
As datas entram no .ics do calendário como eventos de dia inteiro.
```

## 5. Pós, títulos e intercâmbio
```
Crie a aba "Futuro" com: comparativo especialização × mestrado acadêmico × mestrado
profissional × doutorado (duração, custo, peso em prova de títulos — campos editáveis);
checklist de iniciação científica, artigos e tema de TCC forense; pontuação estimada na
prova de títulos; intercâmbio (editais, prazos, nível de inglês, país); FUMP e Cenex
(renovação e requisitos como checklist).
```

## 6. Celular de verdade (PWA)
```
Transforme em PWA: manifest com ícone, tema e nome "Planner UFMG", service worker com
cache do app (não dos dados do Supabase), funcionamento offline salvando no aparelho e
sincronizando ao voltar a conexão. Teste no Lighthouse.
```

## 7. Revisão de segurança
```
Revise o projeto como analista de segurança: RLS de todas as tabelas, uso da service role
só na edge function, ausência de dados pessoais em logs, testes e commits, cabeçalhos de
segurança na Vercel (CSP, HSTS, X-Content-Type-Options, Referrer-Policy) e limitação de
taxa na função do calendário. Corrija o que encontrar e liste o que ficou de fora.
```
