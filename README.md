# Planner UFMG

Planner pessoal de curso e carreira: integralização da Engenharia de Sistemas (UFMG, N-20242),
NSG por semestre e geral, vidas, parciais e faltas, plano até a formatura e calendário
que o Google Agenda assina por link.

## Rodar no Windows (uso local)
1. Instale o **Node.js LTS** em https://nodejs.org (aceite as opções padrão).
2. Descompacte o projeto numa pasta fixa, por exemplo `Documentos\planner-ufmg`.
3. Dê **dois cliques em `iniciar.bat`**. Na primeira vez ele instala as dependências (alguns minutos);
   depois abre o app no navegador em http://localhost:5173.
4. Para fechar, feche a janela preta do terminal.

Dica: crie um atalho do `iniciar.bat` na área de trabalho.

### Onde ficam os dados
No navegador, ligados ao endereço `http://localhost:5173` (a porta é fixa de propósito).
- Use sempre o **mesmo navegador**: os dados do Chrome não aparecem no Edge.
- Limpar os dados de navegação apaga o planner. Por isso, **Painel → Baixar backup** de vez em quando
  e guarde o arquivo no Drive. Para restaurar: **Painel → importar**.

### Calendário
Aba **Calendário**: preencha início e fim do semestre e baixe o `.ics`.
No Google Agenda (computador): Configurações → Importar e exportar → Importar.

### Pelo terminal
```bash
npm install
npm run dev        # abre em http://localhost:5173
npm test           # 12 testes das regras acadêmicas
```

Quiser sincronizar celular e PC e ter o link automático do calendário no futuro?
Siga [docs/DEPLOY.md](docs/DEPLOY.md) (Supabase, gratuito).

## Trazer os dados do protótipo
1. No protótipo (claude.ai), aba **Painel → Backup para o app novo → Baixar backup**.
2. Neste app, **Painel → Importar backup do protótipo** e escolha o `planner-backup.json`.

## O que já funciona
- Painel: NSG geral e por semestre, vidas, integralização por grupo, importação do histórico do SIGA.
- Matérias: situação, faltas, parciais (com conversão para 100), nota final, checklist.
- Currículo: obrigatórias por período, pré-requisitos, planejar.
- Plano até formar: projeção automática respeitando pré-requisitos e distância de períodos.
- Calendário: arquivo .ics para importar; link de assinatura se configurar o Supabase.
- Backup: baixar e importar todos os dados em um arquivo .json.

## Próximos passos
Veja [docs/PROMPTS.md](docs/PROMPTS.md): prompts prontos para o Claude Code continuar
(grade com upload do mapa de ofertas, rotina, concursos, pós e intercâmbio, PWA).

> Repositório **privado** recomendado. Nunca faça commit de PDFs do SIGA, planilhas ou `.env`.
