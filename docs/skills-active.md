# Skills e ferramentas em uso — StudioFlow

> Atualizado em 01/12/2026. Lista curta do que realmente é usado aqui. O método de cada skill está resumido no `AGENTS.md`; ler o `SKILL.md` completo só em trabalho aprofundado.

## Ferramentas do projeto
| Ferramenta | Para quê | Onde |
|---|---|---|
| graphify | Consultar o código pelo grafo (`graphify query`); atualiza a cada parada | `.claude/settings.json`, `graphify-out/` |
| Playwright (MCP) | Testes visuais no navegador | `.mcp.json` |
| Cofre Obsidian | Memória entre sessões | `Documents\Cofre\StudioFlow\` |

## Skills de uso frequente
| Skill | Quando |
|---|---|
| security / verificar-seguranca | Antes de deploy, mudança em login, link público, dados |
| frontend-design (plugin) + design-system-saas | Qualquer tela nova ou ajuste visual |
| copywriting, copy-editing, page-cro | Landing, anúncio, e-mail de venda |
| supabase-postgres-best-practices, supabase-schema-architect | Migration, RLS, performance de query |
| scalability, cost-reducer | Antes de campanha, ao crescer, ao revisar custo |
| self-healing | Depois de erro; os erros já catalogados estão no `AGENTS.md` |
| stripe-integration | Quando o gateway for definido |

## Ainda sem uso (dependem de decisão do David)
- Cobrança: planos, preços e gateway (Stripe ou Mercado Pago).
- WhatsApp automático: escolher provedor (`twilio-communications` só se for Twilio).
- Analytics: Plausible ou GA4 (`analytics-tracking`).

## Segurança — estado
Feito: CORS restrito, cabeçalhos seguros, audit log, isolamento por salão em todos os routers, limite de login por IP, limites próprios (convite, busca por telefone), LGPD no link público.
Pendente: contadores de limite em memória (precisa Upstash Redis ou similar), HSTS, JWT sem invalidação no logout, `npm audit` periódico.
Detalhes: `docs/adr/ADR-005-seguranca-padrao.md` e cofre `Decisões/2026-11-23-achados-de-seguranca`.

## Mockups
`docs/mockups/` guarda só propostas pendentes. O que já foi feito está em `_implementados/` e o que foi descartado em `_descartados/`.
