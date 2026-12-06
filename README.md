# Planner UFMG

Planner pessoal de curso e carreira: integralização da Engenharia de Sistemas (UFMG, N-20242),
NSG por semestre e geral, vidas, parciais e faltas, plano até a formatura e calendário
que o Google Agenda assina por link.

## Rodar no computador
```bash
npm install
npm run dev        # abre em http://localhost:5173
npm test           # 12 testes das regras acadêmicas
```
Sem configurar nada, o app salva só no navegador. Para login, sincronização entre celular e PC
e o link do calendário, siga [docs/DEPLOY.md](docs/DEPLOY.md).

## Trazer os dados do protótipo
1. No protótipo (claude.ai), aba **Painel → Backup para o app novo → Baixar backup**.
2. Neste app, **Painel → Importar backup do protótipo** e escolha o `planner-backup.json`.

## O que já funciona
- Painel: NSG geral e por semestre, vidas, integralização por grupo, importação do histórico do SIGA.
- Matérias: situação, faltas, parciais (com conversão para 100), nota final, checklist.
- Currículo: obrigatórias por período, pré-requisitos, planejar.
- Plano até formar: projeção automática respeitando pré-requisitos e distância de períodos.
- Calendário: datas do semestre e link de assinatura (com Supabase).

## Próximos passos
Veja [docs/PROMPTS.md](docs/PROMPTS.md): prompts prontos para o Claude Code continuar
(grade com upload do mapa de ofertas, rotina, concursos, pós e intercâmbio, PWA).

> Repositório **privado** recomendado. Nunca faça commit de PDFs do SIGA, planilhas ou `.env`.
