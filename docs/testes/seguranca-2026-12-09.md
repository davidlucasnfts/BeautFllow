# Auditoria de segurança da API — 09/12/2026

**Etapa 2 do [plano de lançamento](plano-lancamento.md).** Auditoria feita com o agente `api-security-audit` (leitura de código, OWASP API Top 10). Todas as correções foram aplicadas no mesmo dia, mas **ainda não foram commitadas nem publicadas**.

## Resumo

- 89 rotas tRPC em 18 routers mapeadas.
- 9 achados: 2 críticos, 2 altos, 4 médios e 1 baixo. **Todos foram corrigidos.**
- Bônus: um link de convite adulterado devolvia erro 500 com a consulta SQL. Corrigido também.
- O isolamento por salão (`salonId`) já estava correto na maioria das rotas. Os furos estavam em convite, criação de salão, referências cruzadas e um retorno sem filtro.

## Achados e correções

| # | Gravidade | Problema | Correção | Onde |
|---|---|---|---|---|
| 1 | Crítico | Dono de salão sequestrava qualquer conta: convidava o e-mail, lia o token e aceitava, trocando a senha da vítima | Conta existente precisa confirmar com a **senha atual**, e a senha nunca é alterada. O aceite é atômico, e vínculo ativo em outro salão é recusado. Tela de convite com modo "já tenho conta" | `server/invite-router.ts`, `src/pages/InviteAccept.tsx` |
| 2 | Crítico | `salon.create` promovia funcionário (ou ex-funcionário) a dono do salão antigo | Recusa quem já tem vínculo ativo. Ex-funcionário inativo é ligado ao **novo** salão. Salão e vínculo são criados na mesma transação | `server/salon-router.ts`, `attachUserToSalon` em `server/queries/salon.ts` |
| 3 | Alto | `financial.update` devolvia registro financeiro de outro salão | Retorno filtrado por `salonId` | `server/queries/salon.ts` |
| 4 | Alto | Limite de login contornável: o tRPC em lote mandava centenas de senhas num POST, e o contador era só em memória | Rota sensível só vai **sozinha** (o servidor recusa lote, e o cliente usa `httpLink` para elas). Bloqueio por conta: 10 falhas em 15 min. Recuperação de senha limitada a 3 e-mails por hora. Corpo máximo de 50 MB para 2 MB | `server/boot.ts`, `server/lib/batch-guard.ts`, `contracts/sensitive-procedures.ts`, `src/providers/trpc.tsx`, `server/local-auth-router.ts` |
| 5 | Médio | Agendamento, financeiro, comunicação, termo, comissão e retorno aceitavam cliente/profissional/serviço de outro salão | `assertSameSalon()` antes de gravar. O retorno pós-atendimento passou a filtrar por salão | `server/lib/tenant.ts` e routers |
| 6 | Médio | Papéis não aplicados no servidor | Comunicação segue a matriz de papéis. Cliente: buscar, ver, editar e apagar exigem a área "clients". O painel não entrega o faturamento a quem não acessa o financeiro | `client-router`, `communication-router`, `dashboard-router`, `Dashboard.tsx` |
| 7 | Médio | Agendamento público sem limite: dava para lotar a agenda, e duas reservas simultâneas pegavam o mesmo horário | 5 reservas/min por IP, no máximo 3 reservas futuras por telefone (contadas no banco). Checagem e gravação sob trava `pg_advisory_xact_lock` por salão | `server/public-router.ts`, `server/boot.ts` |
| 8 | Médio | Sessão continuava valendo 7 dias após troca ou recuperação de senha. Link de recuperação reutilizável em corrida | A sessão leva a "impressão" (HMAC) da senha: senha nova derruba todas as sessões. O link é consumido de forma atômica, e os demais links pendentes são invalidados | `server/lib/session-fingerprint.ts`, `server/local-auth-router.ts` |
| 9 | Baixo | Endereço de push livre (SSRF cego) e sequestro de inscrição | Só HTTPS dos serviços oficiais (FCM, Mozilla, Windows, Apple). Reatribuir uma inscrição exige o mesmo usuário ou as mesmas chaves do navegador. O envio também valida | `server/lib/push-endpoint.ts`, `server/queries/push.ts`, `server/lib/push.ts` |

## Verificação

- `npm run check`: OK.
- Build: OK, com o `api/index.js` regenerado.
- Testes: 122/122 OK, dos quais 16 são novos em `server/lib/__tests__/security-fixes.test.ts`. Eles cobrem trava de lote, SSRF, sessão derrubada e bloqueio por conta.
- Teste real no servidor local (sem gravar no banco):
  - lote de 3 logins → 400;
  - login errado → 401;
  - a 10ª falha na mesma conta → 429 "Muitas tentativas para este e-mail";
  - convite falso → página "Convite inválido", sem erro 500;
  - lote normal do app → 200;
  - tela de login → mostra "Email ou senha incorretos".

## O que NÃO foi testado (fazer na Etapa 3, com banco de teste)

Os fluxos que gravam no banco não foram executados, para não sujar os dados reais:

- aceitar convite (conta nova e conta existente);
- criar salão;
- reservar pelo link público;
- trocar ou recuperar senha;
- ver o painel como profissional.

## Efeitos que o David precisa saber

- **Na publicação, todos os usuários serão deslogados uma vez.** As sessões antigas não têm a impressão da senha. É esperado.
- **Logout não derruba sessão em outro aparelho.** Só troca de senha faz isso. Revogar sessão no logout exige guardar estado no banco (decisão futura).
- **Os limites por IP continuam em memória por instância na Vercel.** O bloqueio por conta e o limite por telefone já valem por e-mail e por telefone, o primeiro por instância e o segundo no banco. Limite global de verdade exige Redis/Upstash (TC-SEC-06 continua aberto).
- **Profissional ainda vê a lista de clientes** (nome, telefone, aniversário), porque a agenda e o cadastro rápido dependem dela. Se a regra de negócio for esconder, é preciso uma lista reduzida para a agenda.
- **O botão "copiar link do convite" foi mantido.** Com a correção 1, o link sozinho não dá acesso a contas existentes.

---

# Parte 2 — Auditoria do banco (Supabase)

Feita no mesmo dia, **somente leitura**, com um script de consultas ao catálogo do banco (sem ler dados de clientes). O agente `supabase-schema-architect` não conseguiu consultar a produção (trava de segurança dele), então ele só analisou as migrations e deixou o script. O David autorizou, e o script foi rodado pelo Claude na pasta `app/`.

## O que o banco real mostrou

| Item | Resultado |
|---|---|
| RLS ligado | OK: 20 de 20 tabelas |
| Tabelas sem nenhuma regra (negação total) | 6: `users`, `local_users`, `password_reset_tokens`, `professional_payments`, `client_follow_ups`, `audit_logs` |
| Regras `tenant_isolation_*` | 14 tabelas, comando ALL, para `{public}` (inclui anon). Dependem de `app.current_salon_id`, que o app nunca define |
| Views | Nenhuma |
| Armazenamento (Storage) | Nenhum bucket e nenhuma regra: OK |
| Extensões | Todas em `extensions` (nenhuma em `public`): OK |
| Tabelas fora de `public` | Nenhuma. Publicação realtime vazia: OK |
| Usuário do servidor | `postgres`, com `bypassrls = true`: o RLS não vale para o app, como previsto |
| Privilégios de anon e authenticated em `public` | **TODOS** (SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER) em todas as 20 tabelas e nas sequences |
| Funções em `public` | 2, ambas executáveis por anon: `user_has_salon_access` (security definer sem search_path, quebrada e não usada) e `rls_auto_enable` (criada pelo Supabase, com search_path fixo) |
| Permissões automáticas para tabelas novas | Ativas: tabela nova nasce aberta para anon/authenticated |
| Colunas sensíveis com SELECT para anon | `password_hash`, `tokenHash`, `salon_invites.token`, chaves de push, telefones e e-mails |

## Avaliação

- **Nada vaza hoje.** O RLS ligado e a falta da variável de sessão bloqueiam a chave pública, e o site não usa nem expõe a chave anon.
- **A única barreira é o RLS.** A situação real é mais frouxa do que a Etapa 1 supunha: a chave pública tem permissão total (inclusive apagar e `TRUNCATE`). Se alguém desligar o RLS de uma tabela pelo painel do Supabase, ou um dia criar uma tabela nova sem RLS, ela fica aberta para qualquer pessoa na internet.
- **Gravidade: média (risco latente, sem exploração hoje).**

## Correção

Arquivo `supabase/migrations/017-data-api-deny-all.sql`, **criado e NÃO aplicado**:

- remove as 14 regras antigas;
- remove a função quebrada;
- registra o RLS das tabelas que só existiam no banco real;
- tira todos os privilégios de anon/authenticated em `public` e nas tabelas futuras.

O app não é afetado, porque entra como `postgres`. Não apaga nem altera dados. Aplicar só com a aprovação do David, depois de testar num banco de teste (Etapa 3) e com a cópia de segurança do Supabase em dia.

**Complemento no painel (manual):** em Settings > API do Supabase, desligar a Data API ou tirar `public` de "Exposed schemas". O app não usa.

## Divergências migrations × banco (para registrar)

- O banco real não segue as migrations à risca: `001-schema-inicial.sql` usa `CREATE TYPE IF NOT EXISTS`, que o Postgres não aceita, então o banco foi criado de outro jeito.
- Não há histórico em `supabase_migrations` (a tabela existe, mas o app aplica as migrations por `app/scripts/apply-migration.mjs`).
- Decidir qual pasta de migrations é a oficial (`supabase/migrations` ou `app/db/migrations`).

## Validação da migration 017 no banco de teste (12/12/2026)

Projeto Supabase de teste `studioflow-teste` (conta davidlucasnfts, us-east-1, id `fpqptvrvswvgkzummtmj`), criado só para isso, vazio e separado da produção. A estrutura veio de `app/db/schema.ts` (`drizzle-kit export`, sem conectar em banco nenhum). O Vitrine (outro projeto do David) foi pausado a pedido dele para liberar vaga no plano gratuito.

| Medida | Antes da 017 | Depois da 017 |
|---|---|---|
| Alertas de segurança do Supabase | 20 de nível ERRO ("RLS desligado em tabela pública") | 0 erros, 6 informativos ("RLS ligado sem regra" = negação total, o esperado) |
| Tabelas com RLS ligado | 0 de 20 | 6 de 20 (as 14 restantes ficam fechadas pela falta de permissão) |
| Regras (policies) em `public` | 0 | 0 |
| Permissões de anon/authenticated nas tabelas | todas | **0** |
| Funções de `public` executáveis por anon/authenticated | n/d | **0** |
| Permissões automáticas de tabelas novas (dono `postgres`) | abertas | fechadas (restam só as do dono interno `supabase_admin`, que não é dono das nossas tabelas) |

Conclusão: a 017 roda sem erro e faz o que promete. **Observação:** no banco de produção as 14 tabelas "de salão" já têm RLS ligado (migration 002, 005, 012, 014 e 016). No banco de teste, que nasceu do código, não têm. Isso mostra que **o banco só fica seguro se a 017 for aplicada junto com a estrutura**.

**Ainda não aplicada em produção.**

### Divergência encontrada entre código e produção
- Em produção, `salon_invites.token` é do tipo `uuid`. Em `app/db/schema.ts` é `varchar(36)`. O comportamento é igual para o app, mas o schema do código não reflete o banco real.

---

## Parte 3 — Teste ponta a ponta no banco de TESTE (2026-12-12)

Rodado contra o projeto Supabase `studioflow-teste` (nunca produção), com a migration 017 aplicada, servidor local na porta 3001 e e-mail desligado (`RESEND_API_KEY` vazio). Dois salões separados (A e B) e usuários reais criados pelo próprio roteiro.

**Resultado: 42 passaram, 0 falharam.**

| Achado | Casos | Resultado |
|---|---|---|
| 1 — Convite não sequestra conta | SEC-01, 01b–01e, INV-00..04 | Passou |
| 2 — Dona não cria 2º salão | SEC-02, 02b | Passou |
| 3 — Financeiro de outro salão | SEC-03, 03b | Passou |
| 4 — Bloqueio de login por conta | LOG-01 (11ª tentativa → 429) | Passou |
| 5 — Referência cruzada entre salões | SEC-05, 05b | Passou |
| 6 — Papéis no servidor (profissional) | ROL-01..07 | Passou |
| 7 — Reserva pública (limite por telefone e corrida) | PUB-01..03 | Passou |
| 8 — Sessão e senha / recuperação | SES-01..04, RST-00..04 | Passou |
| 9 — Endereço de push | PSH-01..03 | Passou |
| Lote de tentativas | BAT-01 (400) | Passou |

Observação: o plano grátis permite só 1 acesso, então o roteiro sobe o salão A para `pro` apenas no banco de teste para exercitar convites.
