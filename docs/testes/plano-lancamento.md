# Plano de Testes — Lançamento do StudioFlow

**Versão:** 1.0 · **Data:** 09/12/2026 · **Autor:** Claude · **Aprovação:** David
**Meta:** Fase 4 — Pronto para vender

---

## 1. Objetivo

Validar, numa ordem fixa, tudo o que precisa estar certo para abrir o StudioFlow a clientes pagantes: código, segurança, fluxos de uso, visual, publicação, monitoramento, cobrança, documentos legais, páginas de venda e um piloto com estabelecimentos reais.

Cada etapa diz **o que testar**, **com qual skill ou agente** e **quando está aprovada**. Uma etapa só começa quando a anterior foi aprovada, exceto onde está marcado "em paralelo".

## 2. Situação de partida (09/12/2026)

| Item | Situação |
|---|---|
| Testes automáticos | 10 arquivos, 106 testes, todos passando. Cobertura ~69% (meta 80%) |
| Commits | Segurança e ambiente commitados localmente, **sem push**. Marca nova aplicada, **sem commit** |
| Banco (Supabase) | Plano gratuito. **Ficou pausado por inatividade** e foi restaurado em 09/12 |
| Checklists existentes | `docs/qa-visual-checklist.md`, `docs/DOD.md`, checklist pré-deploy no `docs/adr/ADR-005-seguranca-padrao.md`, `docs/runbooks/deploy.md` e `rollback.md` |
| Decisões do David que travam etapas | Preços e planos (Etapa 7), gateway de pagamento (Etapa 7), plano pago do Supabase (Etapa 5), domínio próprio (Etapa 5) |

## 3. Escopo

**Será testado:** login e cadastro, redefinição de senha, convite de equipe, clientes, serviços, profissionais, produtos e estoque, agenda (dia, semana, ações em massa), fechamento de atendimento e financeiro, termos LGPD, agendamento público (`/agendar/:slug`), notificações, temas, página inicial e proposta, ícones do app instalado, cobrança e páginas por segmento.

**Fora deste plano:**

| Item | Motivo |
|---|---|
| WhatsApp automatizado | Ainda não existe. Terá plano próprio |
| Teste de carga pesado | Volume inicial é pequeno. Revisar com 50+ estabelecimentos |
| Upload de logo do estabelecimento | Ainda não implementado |

## 4. Etapas em ordem cronológica

Legenda de prioridade: **A** = bloqueia o lançamento · **M** = corrigir antes do piloto · **B** = pode ficar para depois.

### Etapa 0 — Homologar o que está pronto e não foi publicado
**Ferramentas:** skill `run` (subir o app), Playwright (telas em 375 px e 1440 px), `docs/qa-visual-checklist.md`.

| ID | Cenário | Resultado esperado | Prior. |
|---|---|---|---|
| TC-MARCA-01 | Menu lateral logado, largo, estreito e no celular | Logo inteiro, sem corte nem sobreposição | A |
| TC-MARCA-02 | Login, página inicial e proposta em 360 px e 1440 px | Logo visível, botões sem quebrar, sem rolagem lateral | A |
| TC-MARCA-03 | Ícone na aba e app instalado no celular | Ícone âmbar novo (Ctrl+F5 se vier o antigo) | M |
| TC-MARCA-04 | Cor da barra do navegador antes e depois do login | Âmbar sem login; cor do tema do estabelecimento depois | M |

**Aprovada quando:** David validar no computador dele. Depois: commit local e pergunta sobre o push.

**Execução (09/12/2026):** TC-MARCA-02 aprovado (login, página inicial e proposta conferidos em celular e computador, logo em negrito, cores da versão 2). TC-MARCA-04 conferido no código (barra âmbar sem login). TC-MARCA-01 aprovado: logo inteiro no menu lateral em computador (1280px), tablet (900px) e no menu do celular (390px). Com o menu recolhido, o desenho atual mostra só o botão de abrir o menu, sem o símbolo; na barra do topo do celular também não há logo. Isso é escolha de design, não defeito. **Falta:** TC-MARCA-03 (ícone no app instalado no celular).

### Etapa 1 — Qualidade do código (antes de qualquer push)
**Ferramentas:** skill `qa` (pipeline completo), skill `testes`, `npm run check`, `npx vitest run --coverage`, `npm run build`.

| ID | Cenário | Resultado esperado | Prior. |
|---|---|---|---|
| TC-COD-01 | Checagem de tipos e build | Zero erros | A |
| TC-COD-02 | Testes automáticos | 100% passando | A |
| TC-COD-03 | Cobertura das regras de negócio (comissão, fechamento, horários livres, estoque) | ≥ 80% nesses módulos | M |
| TC-COD-04 | Dependências com falha de segurança (`npm audit`) | Nenhuma alta ou crítica em produção | A |
| TC-COD-05 | Migrações do banco aplicadas e iguais ao código | Nenhuma pendente | A |

**Aprovada quando:** A sem falhas e relatório do `qa` salvo.

**Execução (09/12/2026):** relatório em `docs/testes/qa-2026-12-09.md`. Score C, aprovado com ressalvas. Sem falha crítica. Pendentes: cobertura (66,5%, meta 80%), 11 erros de lint antigos e `npm audit fix`.

### Etapa 2 — Segurança
**Ferramentas:** agente `api-security-audit` (rotas e permissões), skill `supabase-security-audit` e agente `supabase-schema-architect` (banco), skill `verificar-seguranca` (varredura geral). Base: checklist do ADR-005 e `docs/runbooks/acoes-manuais-pendentes.md`.

| ID | Cenário | Resultado esperado | Prior. |
|---|---|---|---|
| TC-SEC-01 | Usuário do salão A tenta ler ou alterar cliente, agendamento ou financeiro do salão B | Acesso negado, sem dados vazados | A |
| TC-SEC-02 | Funcionário sem permissão de administrador tenta ver financeiro e equipe | Acesso negado | A |
| TC-SEC-03 | Login errado repetido | Bloqueio por IP depois do limite | A |
| TC-SEC-04 | Link público: busca por telefone mostra só o primeiro nome | Nenhum dado além do primeiro nome | A |
| TC-SEC-05 | Logout e troca de senha | Sessão antiga não continua valendo (hoje é ponto conhecido, ver SESSION-CONTEXT) | M |
| TC-SEC-06 | Limites de tentativa com várias instâncias na Vercel | Limite respeitado entre instâncias (exige Redis ou similar) | M |
| TC-SEC-07 | Banco acessível pela internet sem senha (tabelas expostas) | Nenhuma tabela exposta | A |

**Aprovada quando:** nenhum achado crítico ou alto aberto. Achados ficam registrados no cofre (`Decisões/`).

**Execução (09/12/2026):** auditoria da API achou 9 problemas (2 críticos, 2 altos, 4 médios, 1 baixo), todos corrigidos e cobertos por 16 testes novos. Relatório: [seguranca-2026-12-09.md](seguranca-2026-12-09.md). Situação:

- TC-SEC-01, 02, 03 e 05: corrigidos no código e **verificados gravando no banco de teste (2026-12-12: 42 passaram, 0 falharam — ver seguranca-2026-12-09.md, Parte 3)**.
- TC-SEC-04: OK.
- TC-SEC-06: segue aberto (exige Redis).
- TC-SEC-07: OK (RLS ligado nas 20 tabelas, Etapa 1).
- Banco auditado (somente leitura): nada vaza hoje, mas anon/authenticated têm todos os privilégios e só o RLS barra. Correção em `supabase/migrations/017-data-api-deny-all.sql`: **validada no banco de teste** (20 alertas de erro viraram 0), **não aplicada em produção** (aguarda aprovação do David).

### Etapa 3 — Fluxos de uso ponta a ponta (local, com banco real de teste)
**Ferramentas:** Playwright guiado por mim. Skill `plano-de-testes` (este documento) e skill `user-stories` se surgir regra sem critério claro.

| ID | Cenário | Resultado esperado | Prior. |
|---|---|---|---|
| TC-FLX-01 | Cadastro novo → escolher segmento → primeiro acesso | Painel abre com checklist de primeiros passos | A |
| TC-FLX-02 | Cadastrar cliente, serviço e profissional | Aparecem nas listas e na agenda | A |
| TC-FLX-03 | Agendar → iniciar → concluir em 1 toque | Lançamento no financeiro com valor e comissão certos | A |
| TC-FLX-04 | Concluir com adicionais (serviço extra e produto) | Valor somado, estoque baixado, comissão certa | A |
| TC-FLX-05 | Ações em massa (iniciar, concluir e cancelar todos) | Só afetam os itens filtrados, total confere | A |
| TC-FLX-06 | Agendamento pelo link público | Horário ocupado some; cliente novo criado com consentimento LGPD | A |
| TC-FLX-07 | Horário em conflito, profissional de folga, dia fechado | Sistema não deixa agendar | A |
| TC-FLX-08 | Esqueci a senha | E-mail chega e a nova senha funciona | A |
| TC-FLX-09 | Convite de equipe e reenvio | Convidado entra com as permissões certas | A |
| TC-FLX-10 | Termo LGPD assinado no celular | Termo salvo e vinculado ao cliente | M |
| TC-FLX-11 | Notificação de novo agendamento | Chega no navegador e abre o dia certo | M |
| TC-FLX-12 | Despesa, filtro por profissional, mudança de mês no financeiro | Totais e ganho líquido corretos | A |
| TC-FLX-13 | Troca de tema nas configurações | Cores mudam; logo e ícone não mudam | B |

**Aprovada quando:** todos os A passando. Bugs entram na tabela da seção 6.

**Execução (14/12/2026, banco de teste `studioflow-teste`, pela API):** rodada final 32 passaram, 0 falharam; segurança refeita em seguida: 42 de 42. 5 bugs achados e corrigidos (conclusão em dobro, comissão zerada no "Concluir com ajustes", reembolso fora do ganho líquido, agenda interna aceitando horário ocupado, link público recusando o horário colado no anterior) — ver seção 6.

- Passaram: FLX-01, 02, 03, 04 (estoque inclusive; adicional "produto" não existe na conclusão — produto só por movimentação de estoque), 05 (item isolado), 06 (reserva + aceite LGPD), 07 (ocupado recusado ao criar e ao remarcar; horário colado aceito; outro profissional aceito; duas marcações simultâneas gravam só uma), 10, 12. FLX-08 e 09 já cobertos pelo teste de segurança (RST e INV).
- Decisão (David, 14/12): horário ocupado não pode ser agendado — a tela não mostra e o servidor recusa com aviso. Dia fechado continua liberado para a equipe na agenda interna (abrir dia excepcional); o link público recusa.
- Pendentes de navegador (homologação): FLX-05 em massa, FLX-11 (notificação) e FLX-13 (tema).
- Observação: a tela de Comissões calcula com a taxa **atual** do profissional; se a taxa mudar, o histórico muda junto.

### Etapa 4 — Visual e acessibilidade (em paralelo com a Etapa 3)
**Ferramentas:** `docs/qa-visual-checklist.md` (todas as telas, 375 px e 1440 px), agente `web-accessibility-checker`, skill `design-system-saas` para corrigir inconsistências.

| ID | Cenário | Resultado esperado | Prior. |
|---|---|---|---|
| TC-VIS-01 | Todas as rotas no celular | Sem rolagem lateral, botões e textos sem quebrar | A |
| TC-VIS-02 | Contraste de textos e botões | Legível (padrão WCAG AA) | M |
| TC-VIS-03 | Uso só com teclado em login, agenda e agendamento público | Dá para concluir a tarefa | B |

**Execução (15/12/2026, servidor local + banco de teste):**

- **TC-VIS-01 passou:** 17 rotas a 375 px e 13 a 1440 px, mais os 8 formulários de cadastro abertos no celular: sem rolagem lateral, nada fora da tela, nenhum erro no console.
- **TC-VIS-02 (contraste) corrigido:** 6 dos 9 temas tinham texto ilegível sobre a cor do tema (pior caso: branco sobre lilás 1,85:1; botão "Agendar" do link público no rosa 2,06:1). Agora o texto sobre cada cor é escolhido pelo contraste, o texto *na* cor do tema usa um tom mais fundo do mesmo matiz (`--primary-ink`), o anel de foco é sólido e o tema "Luxo" (clínica) ficou um tom mais fundo (#8B5CF6 → #7C3AED). Um teste automático exige ≥ 4,5:1 em todos os temas. Vermelho de excluir, azul padrão e borda do checkbox (aceite LGPD) também ajustados.
- **TC-VIS-03 passou:** login, novo agendamento na agenda e agendamento público feitos só com teclado e gravados no banco. Corrigidos no caminho: calendário em inglês para leitor de tela e sem foco no dia ao abrir; campos sem rótulo ligado (agenda e link público); botão "mostrar senha" fora do Tab; erro de login não anunciado.
- Pendentes (baixo/médio, não bloqueiam): borda dos campos de texto clara (todos têm rótulo); erros do link público só em aviso passageiro; linha expansível da Fila do Dia com botões dentro; contatos do profissional no card da agenda só no mouse.

**Pré-homologação automática (18/12/2026, navegador automático + banco de teste):** ações em massa pela tela (Iniciar/Concluir/Cancelar todos respeitando o filtro de profissional, financeiro e comissão conferidos no banco) e troca dos 6 temas de salão/clínica pela tela de Aparência (logo não muda) — ok. Quadro dos temas: [evidencias/temas-2026-12-18.png](evidencias/temas-2026-12-18.png). Achados e corrigidos: visão **Dia no computador sem navegação de data** (só mostrava hoje, desde 04/10); tema **Luxo** tinha ficado igual ao **Sofisticado** (agora violeta profundo #6D28D9); texto da confirmação em massa dizia "todos do dia" mesmo com filtro. Notificação no celular: só dá para conferir no aparelho do David.

### Etapa 5 — Publicação e teste em produção
**Ferramentas:** agente `vercel-deployment-specialist`, `docs/runbooks/deploy.md` e `rollback.md`. **Push só com autorização do David.**

| ID | Cenário | Resultado esperado | Prior. |
|---|---|---|---|
| TC-PRD-01 | Antes do push: plano do Supabase | Plano pago contratado ou decisão registrada (no gratuito o banco pausa) | A |
| TC-PRD-02 | Push e publicação | Site no ar, sem erro no log da Vercel | A |
| TC-PRD-03 | Repetir em produção TC-FLX-01, 03, 06 e 08 | Mesmo resultado do teste local | A |
| TC-PRD-04 | Instalar o app no celular (só funciona em produção) | Ícone âmbar e app abrindo em tela cheia | M |
| TC-PRD-05 | Domínio próprio com HTTPS | Endereço final funcionando | M |
| TC-PRD-06 | Simular volta de versão (rollback) | Versão anterior volta em minutos | M |

### Etapa 6 — Monitoramento (logo depois da publicação)
**Ferramentas:** skills `sentry:sentry-get-started` e `sentry:sentry-instrument`, skill `analytics-tracking`.

| ID | Cenário | Resultado esperado | Prior. |
|---|---|---|---|
| TC-MON-01 | Erro provocado de propósito | Aparece no Sentry com a tela e a ação | A |
| TC-MON-02 | Funil: visita → cadastro → primeiro agendamento | Cada passo registrado no Analytics | A |
| TC-MON-03 | Alerta de site fora do ar | Aviso chega ao David | M |

**Andamento (18/12/2026):**
- TC-MON-01: OK. Sentry ligado (`organizesystem/studioflow`), erro de teste STUDIOFLOW-1 recebido e alerta disparado.
- TC-MON-02: funil próprio, sem depender da hospedagem: contador anônimo de visitas (migration 018) e tela `/funil`, só para o administrador.
- TC-MON-03: OK. Monitor "StudioFlow no ar" no Sentry (5 em 5 min, avisa após 2 falhas).

### Etapa 7 — Cobrança (depois da decisão de preços)
**Ferramentas:** skill `pricing-strategy` (proposta para o David decidir; base em `docs/requirements/proposta-planos-precificacao.md`), skill `stripe-integration` (ou implementação direta se for Mercado Pago), skill `paywall-upgrade-cro`.

| ID | Cenário | Resultado esperado | Prior. |
|---|---|---|---|
| TC-COB-01 | Assinar plano pago no ambiente de teste do gateway | Plano liberado na hora | A |
| TC-COB-02 | Cartão recusado e Pix não pago | Plano não liberado, aviso claro | A |
| TC-COB-03 | Renovação, cancelamento e troca de plano | Acesso ajustado no dia certo | A |
| TC-COB-04 | Aviso do gateway repetido ou fora de ordem | Nada cobrado ou liberado em dobro | A |
| TC-COB-05 | Limite do plano grátis (ex.: 1 profissional) | Bloqueio com convite para mudar de plano | A |

### Etapa 8 — Documentos legais (em paralelo com as Etapas 5 a 7)
**Ferramenta:** agente `legal-advisor`, com base em `docs/LGPD.md`. Revisão final por advogado.

| ID | Cenário | Resultado esperado | Prior. |
|---|---|---|---|
| TC-LEG-01 | Termos de uso e política de privacidade publicados e com aceite no cadastro | Aceite registrado com data | A |
| TC-LEG-02 | Pedido de exclusão de dados de um cliente final | Dados removidos ou anonimizados | A |
| TC-LEG-03 | Contrato de assinatura (cancelamento, reembolso) | Coerente com o que a cobrança faz | A |

### Etapa 9 — Páginas de venda e conversão
**Ferramentas:** skills `frontend-design`, `copywriting`, `page-cro`, `seo-audit`, `schema-markup`, `signup-flow-cro`, `onboarding-cro`. Agente `engenheiro-react-frontend` para construir as páginas por segmento (mockups aprovados em `docs/mockups/landing-segmento-*.html`).

| ID | Cenário | Resultado esperado | Prior. |
|---|---|---|---|
| TC-VEN-01 | `/salao-de-beleza`, `/barbearia`, `/estetica` | Iguais ao mockup aprovado, rápidas no celular | M |
| TC-VEN-02 | Promessas da página | Só o que o sistema faz de verdade | A |
| TC-VEN-03 | Título, descrição e prévia ao compartilhar | Corretos no Google e no WhatsApp | M |
| TC-VEN-04 | Do botão "Testar grátis" até o primeiro agendamento | Menos de 5 minutos para alguém novo | M |

### Etapa 10 — Piloto com estabelecimentos reais
**Ferramentas:** skill `launch-strategy` (plano do piloto), skill `customer-support` (respostas e roteiro de dúvidas), skill `email-sequence` (boas-vindas e ativação, via Resend).

| ID | Cenário | Resultado esperado | Prior. |
|---|---|---|---|
| TC-PIL-01 | 1 salão, 1 barbearia e 1 clínica usando por 2 semanas | Usam a agenda todos os dias sem planilha paralela | A |
| TC-PIL-02 | Problemas relatados | Nenhum bug crítico aberto no fim do piloto | A |
| TC-PIL-03 | Disposição a pagar | Pelo menos 2 dos 3 aceitam o preço definido | M |

**Aprovado quando:** critérios A atendidos. Aí o lançamento aberto é liberado.

## 5. Critérios de saída do plano

- [ ] 100% dos cenários **A** executados e aprovados
- [ ] Cenários **M** com pelo menos 90% aprovados, e o restante com data
- [ ] Nenhum bug crítico ou alto aberto
- [ ] Banco em plano que não pausa, monitoramento ativo e rollback testado
- [ ] Aprovação do David

## 6. Registro de bugs encontrados

| Data | ID do cenário | O que aconteceu | Gravidade | Situação |
|---|---|---|---|---|
| 09/12/2026 | TC-PRD-01 | Banco pausado por inatividade no plano gratuito; login quebrou | Crítica | Restaurado; falta decidir plano pago |
| 09/12/2026 | TC-SEC-01 | Convite permitia sequestrar conta existente; criar salão promovia funcionário a dono | Crítica | Corrigido (não publicado) |
| 09/12/2026 | TC-SEC-03 | Limite de login contornável por lote do tRPC | Alta | Corrigido (não publicado) |
| 09/12/2026 | TC-SEC-01 | Edição financeira devolvia registro de outro salão | Alta | Corrigido (não publicado) |
| 09/12/2026 | TC-SEC-07 | Chave pública do Supabase com privilégio total nas tabelas (só o RLS barra); 14 regras antigas e 1 função quebrada | Média | 017 validada em teste; produção pendente |
| 09/12/2026 | — | Link de convite adulterado devolvia erro 500 com a consulta SQL | Média | Corrigido (não publicado) |
| 14/12/2026 | TC-FLX-03 | Dois toques simultâneos em "Concluir" lançavam o atendimento 2 vezes (receita e comissão em dobro) | Alta | Corrigido (não publicado) |
| 14/12/2026 | TC-FLX-04 | "Concluir com ajustes" gravava comissão 0: ganho líquido inflado e diferente da tela de Comissões | Alta | Corrigido (não publicado) |
| 14/12/2026 | TC-FLX-12 | Reembolso não descontava do ganho líquido | Média | Corrigido (não publicado) |
| 14/12/2026 | TC-FLX-07 | Agenda interna: o servidor aceitava horário ocupado (só a tela escondia), inclusive ao remarcar | Média | Corrigido (não publicado) — decisão do David: horário ocupado não pode ser agendado |
| 18/12/2026 | TC-FLX-05 | Visão Dia no computador sem botões de trocar o dia (só mostrava hoje) | Alta | Corrigido (não publicado) |
| 18/12/2026 | TC-FLX-13 | Tema Luxo igual ao Sofisticado depois do ajuste de contraste | Baixa | Corrigido (não publicado) |
| 15/12/2026 | TC-VIS-02 | Texto ilegível sobre a cor do tema em 6 de 9 temas (até 1,85:1), inclusive o botão "Agendar" do link público | Alta | Corrigido (não publicado) |
| 15/12/2026 | TC-VIS-03 | Calendário em inglês para leitor de tela e sem foco no dia; campos sem rótulo; "mostrar senha" fora do Tab | Média | Corrigido (não publicado) |
| 14/12/2026 | TC-FLX-07 | Link público recusava o horário logo depois de cada atendimento ("12:00:00" comparado com "12:00") | Alta | Corrigido (não publicado) |
