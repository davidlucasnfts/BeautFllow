# StudioFlow — Estrutura de Documentação

> **Data:** 12/05/2026
> **Regra:** Antes de criar/modificar qualquer arquivo de documentação, consultar este arquivo.

---

## Mapa de Arquivos

| Arquivo | Função | Quem atualiza | Quando atualizar |
|---------|--------|---------------|------------------|
| `AGENTS.md` | Regras de codificação do projeto | Kimi | Nova regra técnica |
| `MEMORY.md` | Histórico de funcionalidades entregues | Kimi | Feature concluída |
| `SESSION-CONTEXT.md` | Estado atual da sessão | Kimi | A cada sessão |
| `CLAUDE.md` | Instruções para o Claude Code: grafo do código, cofre Obsidian e rotina de encerrar sessão (as regras do projeto continuam no `AGENTS.md`) | Claude | Mudança na rotina de trabalho com o Claude |
| `.mcp.json` | Liga o Playwright (testes visuais) neste projeto | Claude | Novo MCP do projeto |
| `.graphifyignore` | Arquivos que o grafo do código deve ignorar (bundle gerado) | Claude | Novo arquivo gerado no repositório |
| `ROADMAP.md` | Planejamento e fases do projeto | Kimi | Mudança de escopo |
| `MestreProjects.md` | Padrões para TODOS os projetos | Kimi | Apenas quando David pedir "para todos" |
| `docs/adr/ADR-NNN-*.md` | Decisões arquiteturais | Kimi | Decisão significativa |
| `docs/runbooks/*.md` | Procedimentos operacionais | Kimi | Novo procedimento |
| `docs/runbooks/estrategia-infra-escala.md` | Custos, gatilhos de upgrade e backup | Kimi | Mudança de fase/infra |
| `docs/requirements/RF-NNN.md` | Requisitos funcionais | Kimi | Novo requisito |
| `docs/requirements/regras-de-negocio.md` | Regras de negócio (RN-NNN) | Kimi | Nova regra de negócio |
| `docs/requirements/proposta-planos-precificacao.md` | Proposta de planos/preços (status: proposta) | Kimi | Decisão de precificação |
| `docs/qa-visual-checklist.md` | Checklist de QA visual (375px/1440px) | Kimi | Novo padrão de verificação |
| `docs/testes/plano-lancamento.md` | Plano de testes do lançamento: 11 etapas em ordem, cada uma com skill/agente, cenários e critério de aprovação | Claude | Etapa concluída, bug encontrado ou escopo novo |
| `docs/testes/qa-AAAA-MM-DD.md` | Relatório da Etapa 1 (qualidade: testes, cobertura, lint, build, dependências) | Claude | A cada rodada do pipeline de QA |
| `docs/testes/seguranca-AAAA-MM-DD.md` | Relatório da Etapa 2 (auditoria de segurança: achados, correções, o que falta testar) | Claude | A cada auditoria de segurança |
| `docs/testes/homologacao-AAAA-MM-DD.md` | Roteiro de homologação local para o David (o que conferir na tela, contas de teste) | Claude | Antes de cada deploy que exige validação do David |
| `docs/testes/evidencias/` | Prints e quadros de evidência dos testes (ex.: comparativo de temas) | Claude | Quando um teste visual precisa de prova |
| `docs/ui-improvements-playbook.md` | Padrões de UI aprovados por página (base: Agenda) | Kimi | Antes de melhorar qualquer tela |
| `docs/mockups/*.html` | Prévias visuais navegáveis de propostas de UI (botões, telas, funcionalidades) | Kimi | Quando David pedir para visualizar algo externamente |
| `docs/DOR.md` | Definition of Ready | Kimi | Mudança no processo |
| `docs/DOD.md` | Definition of Done | Kimi | Mudança no processo |
| `docs/LGPD.md` | Compliance LGPD | Kimi | Mudança legal |
| `docs/documentacao-estrutura.md` | Este arquivo | Kimi | Nova categoria de doc |

---

## Regras Anti-Duplicação

- **NUNCA** duplicar informação entre `MEMORY.md` e `SESSION-CONTEXT.md`
- **NUNCA** duplicar regras de segurança entre `AGENTS.md` e `docs/adr/`
- **NUNCA** salvar no `MestreProjects.md` sem explicitamente ser "para todos os projetos"
- **SEMPRE** preferir expandir arquivo existente a criar novo

---

## Checklist antes de criar novo arquivo

```
□ Já existe arquivo com essa função? (ver tabela acima)
□ Se sim, expandir o existente em vez de criar novo
□ Se não, qual é a função única deste arquivo?
□ Adicionar neste mapa após criar
```
