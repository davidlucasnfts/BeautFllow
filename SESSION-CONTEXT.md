# SESSION-CONTEXT — Estado Atual do Projeto

> **Handoff — 02/11/2026:** O David está migrando a continuidade do projeto para outra IA. Esta é a versão mais recente do estado do projeto. A próxima IA deve começar lendo os arquivos listados abaixo e seguir estritamente o `AGENTS.md`.

> **Prompt recomendado para a nova IA:**
> "Você está assumindo o projeto StudioFlow. Leia obrigatoriamente: `AGENTS.md`, `SESSION-CONTEXT.md`, `ROADMAP.md`, `MEMORY.md` e `docs/documentacao-estrutura.md`. Siga todas as regras do `AGENTS.md`. Responda sempre em português, modo direto, priorizando linguagem de negócio. Antes de criar ou modificar qualquer arquivo de documentação, consulte `docs/documentacao-estrutura.md`. A meta atual é a Fase 4 — Pronto para vender. As decisões pendentes do David estão na seção 'Decisões pendentes / Ações manuais' deste arquivo."

> **Atualizado em:** 13/11/2026 (fechamento automático + ações em massa + padronização de botões entregues — ver item 2 de "Onde paramos". Commits do dia: `17425e5` → `f68ff6b`, todos em produção)
> **Atualização 24/11/2026 — reforço de segurança (commit local, sem push):** (1) limite de tentativas de login agora conta por IP e não pode mais ser contornado trocando um cabeçalho; (2) aceite de convite de equipe e busca de cliente por telefone no link público ganharam limite próprio (20/min por IP); (3) link público passou a mostrar só o primeiro nome do cliente encontrado; (4) agendamento público não marca mais consentimento LGPD em cliente que já existia (só em cliente novo). Pendente: contadores de limite ficam na memória do servidor (na Vercel cada instância conta separado) — resolver exige Upstash Redis ou similar; decisão do David. Detalhes: cofre `Decisões/2026-11-23-achados-de-seguranca`. Falta homologar o login em produção após o deploy.
> **Atualização 18/12/2026 — Etapas 0 a 4 do plano de lançamento concluídas (tudo em commit local, sem push):** marca nova aplicada (07/12); 9 achados de segurança corrigidos (teste 42/42); auditoria do banco + migration `017-data-api-deny-all.sql` aplicada só no banco de teste `studioflow-teste`; fluxos ponta a ponta 32/32, com 5 bugs reais corrigidos (concluir 2x gerava 2 lançamentos, comissão zerada no checkout manual, estornos fora do ganho líquido, agenda da equipe aceitava horário ocupado, link público recusava o horário logo após um atendimento); acessibilidade e contraste AA em todos os 9 temas (Lilás Luxo escurecido para `#6D28D9`); navegação de dias na visão Dia do desktop corrigida. Homologação local aprovada pelo David em 18/12 (cores e notificação no celular). Roteiro: `docs/testes/homologacao-2026-12-18.md`. **Próximo: Etapa 5 em chat novo** — push/deploy, backup do Supabase e aplicar a 017 em produção (com aprovação), desligar a Data API no painel, testar em produção. Pendentes: Redis para limites (TC-SEC-06), plano pago do Supabase, preços/gateway, domínio.
> **Atualização 18/12/2026 (noite) — Etapas 5 e 6 concluídas, em produção:** Data API desligada; migration 017 e 018 aplicadas em produção; comissões corrigidas (usa o valor gravado no fechamento, saldo acumulado, histórico por mês); ícone do app ajustado; Sentry + monitor de disponibilidade; funil em `/funil` (só administrador, `local_users.role='admin'`). Sem rota de teste, `npm run check` ok. **Planos decididos (sem código ainda):** Start R$ 39,90 / Pro R$ 69,90 / Premium R$ 99,90 (1 / até 5 / até 10 profissionais), 14 dias grátis sem cartão, sem plano grátis, preço de fundador — ver `docs/requirements/proposta-planos-precificacao.md`. **Próximo: Etapa 7 (cobrança):** escolher o gateway (Mercado Pago, Stripe ou Asaas; Claude pesquisa as taxas) e construir assinaturas, teste de 14 dias, limite de profissionais e tela de planos. Etapa 8 (termos e privacidade) pode andar em paralelo. Pendentes: ensaio de rollback (TC-PRD-06), Redis para limites, domínio (compra por último), fallback `studioflow.vercel.app` errado em `boot.ts`/`origin.ts`/runbooks.
> **Sessão atual encerrada.** Próxima sessão: abrir um **chat novo** e dizer "continua do SESSION-CONTEXT.md" — a memória do projeto está neste arquivo + `MEMORY.md` + `AGENTS.md` + `ROADMAP.md` + `MestreStudioFlow.md`, não no histórico do chat.

---

## Resumo da sessão 07/11 — Fluxo de notificação, ações por status, grade dinâmica e push local

**Clique na notificação push → Dia destacado (em vez de edição):**
- Ao clicar no alerta de novo agendamento online, o app abre na visão Dia do atendimento com o card destacado (borda + scroll automático), ações rápidas visíveis — não abre mais o formulário de edição.
- Desktop: destaque no EventCard da DayView. Mobile: item destacado e expandido na Fila do Dia.
- Fluxo aprovado pelo David em 07/11.

**Botões de ação corrigidos por status:**
- Antes, "Concluir" aparecia mesmo em agendamento recém-criado (scheduled). Agora: Concluir só aparece com status `in_progress` (após Iniciar).
- Matriz atual: scheduled/confirmed/checked_in → Iniciar, Editar, Cancelar · in_progress → Editar, Concluir, Cancelar · demais → sem ações.
- Iniciar agora também aparece para checked_in (cliente que já chegou).
- Arquivos: `AppointmentActions.tsx`, `FilaDoDia.tsx`.

**Cards da agenda na cor do tema (decisão do David 07/11):**
- Removida a cor sorteada do profissional dos cards (visão dia e semana). Antes cada profissional tinha uma cor da paleta rotativa (`PROFESSIONAL_COLORS`), deixando a agenda com "muitas cores".
- Agora todos os cards usam cor sutil do tema do estabelecimento via `hsl(var(--primary) / x)`: fundo 7% + borda lateral 55% no dia; fundo 5% na semana; destaque de push 15% + anel.
- Visual padronizado por segmento automaticamente: rosa (salão), dourado/preto (barbearia), lilás (estética).
- Cor do profissional restante só no avatar/tooltip da ficha (identificação sutil).
- Motivo técnico do style inline: token `primary` do Tailwind sem `<alpha-value>` não gera utilitários com opacidade, e classes arbitrárias com `var()` não são geradas no build.

**Grade da visão Dia dinâmica:**
- Antes fixa em 8h–20h (constantes START_HOUR/END_HOUR), escondendo agendamentos fora da faixa (relato: agendamento das 21h não aparecia).
- Agora a grade segue o horário de funcionamento do salão (Configurações → Horário) e expande automaticamente para incluir agendamentos fora do horário (cálculo em minutos para não cortar eventos com minutos, ex: 21:30).
- Constantes fixas removidas de `calendar/constants.ts`. Arquivos: `DayView.tsx`, `AgendaViews.tsx`, `Appointments.tsx`.

**Push local funcionando (service worker no dev):**
- O registro via `virtual:pwa-register` caía no fallback do SPA (devolvia index.html) — o service worker nunca registrava. Corrigido com registro manual por ambiente em `main.tsx` (dev: `/dev-sw.js?dev-sw` como módulo · prod: `/sw.js`).
- `sw.ts` ganhou `skipWaiting()` + `clients.claim()` (sem isso o SW ficava em "waiting" e o `serviceWorker.ready` estourava o timeout de 5s) e o workbox só é carregado em produção (import dinâmico — no dev o import estático quebrava a avaliação do dev-sw.js e matava os handlers de push).
- Fluxo validado pelo David: agendou pelo link online → toast do Windows → clique abriu no dia destacado.
- Detalhe de teste local: a notificação chega como toast nativo do Windows mesmo com a janela em segundo plano; o modo "device toolbar" do F12 não interfere.

**Validações:** `npm run check` ✅ · `npm run test` 104/104 ✅. **Não pushado em produção.**

**Próximo passo:** push para produção (Vercel) + smoke test no celular real (só funciona em HTTPS).

---

## Resumo da sessão 06/11 — Configurações, edição de agendamentos e push notifications

**Configurações:**
- Removida a duplicação do card "Aparência do sistema" na tela de configurações.
- Card de horário renomeado para "Horário de funcionamento e agendamento online" e ganhou explicação clara de que as regras valem para o link público; na agenda interna o dono agenda livremente.

**Edição de agendamentos:**
- Ação "Editar" adicionada em todos os agendamentos ativos (scheduled, confirmed, checked_in, in_progress) no mobile (Fila do Dia) e desktop (semana/dia).
- Reaproveitado o diálogo de novo agendamento no modo edição, permitindo alterar cliente, profissional, serviço, serviços adicionais, data, horário e observações.
- Valor e comissão continuam sendo ajustados no checkout/financeiro, não no diálogo de edição.

**Horário de funcionamento:**
- Abertura e fechamento agora podem ser configurados de `00:00` a `23:59`, permitindo qualquer jornada (inclusive 24h).

**Dados do estabelecimento:**
- Telefone, e-mail, endereço, cidade e UF agora atualizam na tela imediatamente após salvar, sem precisar recarregar a página.

**Serviços adicionais:**
- Campo ficou destacado com cor do tema para não passar despercebido.
- Chips/tags de serviços adicionais já selecionados agora usam a cor do tema do estabelecimento (ex.: rosa para salão, preto/dourado para barbearia, lilás para estética) em vez de cinza padrão.

**Correção de bug:**
- Erro ao salvar edição de agendamento corrigido: `appointmentDate` estava sendo convertido para `Date` no backend, mas a coluna do banco espera string. Agora a edição salva corretamente.

**Notificações push no celular (Opção A implementada):**
- Nova tabela `push_subscriptions` (migration 016) para guardar assinaturas de dispositivos.
- Novo router `push` com endpoints para obter chave pública VAPID e registrar/cancelar assinatura.
- Service worker customizado (`src/sw.ts`) com suporte a eventos `push` e `notificationclick`.
- Registro manual do service worker no `main.tsx` (rota `/sw.js`) para funcionar em dev e produção.
- Card "Notificações no celular" em Configurações para o dono ativar/desativar push.
- Timeout no carregamento do service worker evita que o botão fique travado.
- URL da notificação corrigida para `/appointments`, evitando erro 404 ao abrir o app pelo alerta.
- Clique na notificação agora abre o agendamento específico (`/appointments?appointment=ID`).
- Agendamento online exibe o nome digitado na confirmação e na notificação, mesmo quando o telefone já existe no cadastro.
- Agendamento online: campo WhatsApp agora vem antes do nome e preenche o nome automaticamente quando o cliente já está cadastrado.
- Redesign da tela de agendamento online com passos visuais, resumo do agendamento, checkbox LGPD destacado e botão Agendar sticky no mobile.
- Validação da chave VAPID no frontend alerta quando a env var está com espaços, aspas ou formato inválido.
- Validação da chave VAPID no backend: notificações só ativam se a chave pública tiver 87 caracteres e decodificar para 65 bytes.
- Quando uma cliente agenda pelo link online, o salão recebe notificação push com nome, procedimento, data e horário.
- Variáveis de ambiente VAPID adicionadas ao `.env.example`.

**Próxima etapa:** decidir provedor e arquitetura da Opção B (notificação por WhatsApp para o dono), documentada em `docs/adr/ADR-006-notificacoes-push-e-whatsapp.md`.

---

## Resumo das sessões (19/10–21/10) — Agendamento facilitado completo

**Sessão 19/10 — Onboarding dentro do agendamento:**
- Dono novo consegue cadastrar o primeiro cliente dentro da própria tela de agendamento, sem sair do fluxo (nome, telefone e autorização LGPD)
- Agenda ganha guia de primeiros passos: cadastrar 3 serviços e 3 profissionais, com botão "Sou eu" pra usar o próprio nome como profissional
- Diálogo de novo agendamento avisa o que ainda falta cadastrar (cliente, serviço ou profissional)
- Aba Clientes ganha filtro/badge "Sem nascimento" pra lembrar de completar a data (usada depois em relatórios e promoções de aniversário)
- Configurações ganha toggle "Mostrar guia de primeiros passos" (o dono pode desligar quando quiser)
- Ajustes: removeu botão duplicado de cadastrar cliente; banner de instalação no celular ficou mais limpo, com um botão principal e passo a passo escondido

**Sessão 21/10 — Cadastro rápido de profissional e serviço (PUSHADO):**
- Dono consegue cadastrar profissional e serviço direto dentro da tela de agendamento (padrão usado por Booksy e AgendaPro)
- Profissional: nome + comissão opcional + botão "Sou eu"
- Serviço: nome + preço + duração
- No checkout (finalizar atendimento), dá pra criar um serviço extra e o valor já entra no total automaticamente
- **Aprendizado técnico registrado:** no mobile, não se pode trocar um campo de seleção por um formulário enquanto o dropdown está aberto — isso deixava o menu "preso" na tela e travava os botões. Solução: campos sempre visíveis, mini-form aparece abaixo deles, e só um mini-form aberto por vez

## Resumo da sessão (18/10) — Configurações, acessibilidade e correções no Financeiro

**PUSH em 18/10 (17 commits):** Configurações do estabelecimento concluídas, fonte maior no desktop, redesign do horário de funcionamento e correção do erro ao editar lançamento financeiro.

**Lote 17/10b — Configurações v1:**
- Dono pode configurar dias e horários de funcionamento, pausa de almoço e antecedência do agendamento online
- Pode pausar o link de agendamento online (cliente vê aviso e é direcionado pro WhatsApp)
- Pode trocar o segmento (salão/barbearia/estética), com tema atualizado automaticamente
- **Ficaram pra depois:** upload de logo do estabelecimento, WhatsApp separado + Instagram na página pública, lembretes automáticos de WhatsApp, CNPJ/razão social e exibição do plano atual

**Lote 17/10 — Melhorias visuais + convites da equipe:**
- Textos secundários ficaram mais escuros, mais fáceis de ler
- Cards de termos de autorização ajustados pra não estourarem a tela no celular
- Convites de equipe podem ser reenviados e copiados por link (funciona bem pelo WhatsApp enquanto o domínio de e-mail não está verificado)

**Lote 16/10 — Ciclo de consentimento LGPD fechado:**
- Termos de autorização ganham 4 modelos prontos (LGPD, procedimentos químicos, estética e uso de imagem)
- Cliente novo aceita os termos no cadastro e no agendamento online
- Ficha do cliente permite coletar assinatura digital do termo
- Tela de termos mostra quantas assinaturas cada um tem e permite ativar/desativar sem perder histórico
- Antes dessa entrega, o alerta de consentimento pendente nunca zerava porque o sistema não gravava o aceite

**TUDO PUSHADO para produção em 15/10** (~31 commits). Lotes:
- **Marca (13-14/10):** logo original da IA do David é a fonte de tudo (pipeline `process-brand-logo.mjs` → `public/brand/` + ícones PWA); lockup em sidebar (desktop+mobile, drawer mobile corrigido pra sempre mostrar logo+cartão), landing, login, proposta, rodapés; SVGs recriados descartados
- **Financeiro completo (15/10, proposta aprovada `docs/mockups/_implementados/proposta-melhorias-financeiro.html`):** tipo Despesa (migration 015 aplicada no banco), ganho líquido real (receita − comissões − despesas) + card Despesas, edição de profissional/comissão, mês/formas em pt-BR, seletor de mês padronizado, filtro por profissional (chips) nas Comissões
- **Polimentos (15/10):** card de profissional com avatar de iniciais + comissão oculta quando zero; cor do profissional automática (paleta rotativa, campo removido — mesmo padrão da cor do serviço); Produtos com resumo 3 colunas no mobile, filtro "Só estoque baixo", badge "Ativo" redundante removido
- **Infra (15/10):** script `app/scripts/apply-migration.mjs` — Kimi aplica migrations sozinho via DATABASE_URL do `.env` (regra salva no AGENTS.md, não precisa mais de ação manual do David)
- **Regra de processo (15/10):** AGENTS.md ampliado — qualquer melhoria em tela existente exige proposta em `docs/mockups/` + autorização explícita antes de alterar código

---

## Onde paramos — próximos passos (ordem)

1. **AUDITORIA TÉCNICA CONCLUÍDA (09/11)** — ver seção "Auditoria técnica" abaixo. **✅ `npm audit fix` executado em 09/11** (só `package-lock.json`, zod HIGH corrigido; 21 moderadas restantes, todas dev-only/transitórias). Check + 104 testes + build validados.
2. **✅ FECHAMENTO AUTOMÁTICO + AÇÕES EM MASSA IMPLEMENTADOS (13/11, aprovado pelo David)** — commits `17425e5` → `f68ff6b`. Entregas:
   - **Concluir em 1 toque:** gera o lançamento financeiro (valor da tabela + comissão calculada do profissional) sem abrir o checkout; "Concluir com adicionais" abre o checkout completo. Corrigiu o gap da comissão zerada. Configuração em Configurações → Fechamento de atendimentos (ligada por padrão, pagamento padrão Pix).
   - **Ações em massa nas visões Dia e Semana:** barra Iniciar todos / Concluir todos (total estimado na confirmação) / Cancelar todos, respeitando os filtros ativos. Só aparece quando há itens no status correspondente.
   - **Padronização visual:** ordem única (Iniciar → Concluir → Concluir com adicionais → Editar → Cancelar), grid 2 colunas nos botões da fila mobile, barra em massa responsiva (mobile empilhado / desktop em linha).
   - Detalhes: `docs/mockups/_implementados/proposta-fechamento-automatico.html`. **Falta: validação manual em produção (fechar um atendimento real e conferir o financeiro).**
3. **Análise de negócio concluída (02/11, ampliada 09/11)** — ROADMAP estratégico com concorrência e funil. Meta atual: **Fase 4 — Pronto para vender**.
4. **Push em produção feito em 07/11** (commit `285c9ab`) + **09/11** (`0aa18a5`, audit fix): notificação → dia destacado, botões por status, grade dinâmica, cards na cor do tema, fix do service worker. Falta: smoke test.
5. **Próxima decisão do David:** definir planos e preços (Free / Essencial / Pro) e escolher gateway de pagamento (Stripe ou Mercado Pago). Sem isso, não dá para implementar cobrança. (Sugestão de preços e comparativo já estão no ROADMAP.)
6. **Smoke test em produção:** validar cadastro de cliente → serviço → profissional → agendamento → checkout → financeiro.
7. **Landings por segmento:** mockups aprovados em `docs/mockups/landing-segmento-*.html` → codificar rotas `/salao-de-beleza`, `/barbearia`, `/estetica`.
8. **Ativar Sentry + Analytics** antes de abrir para clientes pagantes (funil está cego — ver análise no ROADMAP).
9. **Decisões operacionais pendentes:** ver seção abaixo.

---

## Marca atual (18/12/2026 — aprovada pelo David)
- Símbolo: calendário âmbar com argolas brancas e o S branco — **arte original criada no Muse, sem redesenho** (só o fundo creme foi removido). Nome em Cormorant Garamond, "Studio" preto `#151515` e "Flow" âmbar `#eeb014`
- Ícone do celular: o calendário ocupa o ícone inteiro, sem fundo creme
- Fontes em `docs/brand/` (`simbolo-original.png` 4096 px + fonte); `app/scripts/generate-brand.mjs` gera `docs/brand/simbolo.png` (sem fundo), logo e ícones. Versão para fundo escuro: `docs/brand/logo-escuro.png`. Decisão: cofre `Decisões/2026-12-18-logo-calendario`
- A cor da marca vale para logo, ícones e barra do navegador; cores das telas e temas não mudaram
- Falta versão em vetor (SVG)

---

## Decisões pendentes / Ações manuais (David)

**Prioridade 1 — bloqueiam a venda:**
- [ ] **Definir planos e preços:** Free (1 usuário), Essencial (R$ ?/mês), Pro (R$ ?/mês). Quais limites por plano?
- [ ] **Escolher gateway de pagamento:** Stripe (melhor UX, taxa em dólar) ou Mercado Pago (mais barato, PIX/boleto nativo)?
- [ ] **Comprar domínio `studioflow.com.br`** e configurar na Vercel

**Prioridade 2 — segurança e monitoramento:**
- [ ] **Ativar Sentry:** criar projeto em sentry.io e adicionar `VITE_SENTRY_DSN` no Vercel
- [ ] **Ativar Analytics:** escolher Plausible (pago, privativo) ou Google Analytics 4 (gratuito)
- [ ] **Remover env vars obsoletas do Vercel:** `APP_ID` e `OWNER_UNION_ID` (Settings → Environment Variables). `APP_SECRET` e `DATABASE_URL` **permanecem**

**Prioridade 3 — diferenciais de produto:**
- [ ] **WhatsApp automatizado:** escolher provedor (WhatsApp Business API oficial, Wati, Evolution API, Z-API). Projeto envolve Vercel Cron + envio de mensagens.
- [ ] **Logo do estabelecimento:** criar bucket no Supabase Storage e habilitar upload na aba Configurações
- [ ] **WhatsApp/Instagram na página pública:** separar do telefone do salão

**Prioridade 4 — polimento:**
- [x] **Marca nova (calendário do Muse)** aprovada pelo David em 18/12
- [ ] **Testar instalação do PWA** em celular real (só funciona em produção/HTTPS)
- [ ] **Renomear repositório GitHub** `BeautFllow` → `studioflow` (opcional)
- [ ] **Apagar usuário de teste** `teste.kimi.2026@gmail.com` no Supabase (opcional)

**Já feito:**
- [x] Push 18/10 em produção (Configurações v1, fixes Financeiro)
- [x] Push 21/10 em produção (cadastro rápido profissional/serviço)
- [x] Envio de e-mail (Resend) configurado na Vercel para convites de equipe — lembrar: sem domínio verificado, e-mails de terceiros caem na caixa âmbar; quando comprar `studioflow.com.br`, verificar domínio no Resend e configurar `RESEND_FROM=StudioFlow <contato@studioflow.com.br>`

**Migrations aplicadas direto no banco pelo Kimi** (001–014, todas ✅; convites usam `RESEND_API_KEY`/`RESEND_FROM` já configuradas)

---

## ✅ Copy da landing corrigida — 18/11/2026 (melhoria 1 da proposta geral)

Todas as promessas inexistentes foram removidas da landing e substituídas por copy do que o app entrega:
- **Home.tsx:** stats reais, 6 features reais (agendamento online, status de clientes, fechamento com comissão, LGPD, push, estoque), planos pagos substituídos por "Grátis durante o beta", hero sem "lembretes automáticos", footer sem links mortos
- **TestimonialsSection:** depoimentos inventados (com métricas fabricadas) substituídos por 3 cards de diferenciais reais
- **SocialProofSection:** logos fictícios e selo "ISO 27001" removidos; badges reais (LGPD, HTTPS, dados isolados, auditoria)
- **HowItWorksSection:** removidos "importação CSV", "lembretes WhatsApp", "lista de espera"
- **CTASection:** removidos "teste 14 dias", "200 salões", "suporte WhatsApp"
- **index.html:** meta description sem "comunicação omnichannel"

## Análise de melhorias geral — 18/11/2026

**Arquivo navegável:** `docs/mockups/proposta-melhorias-geral.html` — 13 áreas analisadas no código real, cada uma com "como está hoje" (wireframe) vs "proposta" (wireframe), e tabela de prioridades.

**Achado principal:** a landing promete o que NÃO existe (confirmações automáticas, fotos antes/depois, lista de espera, QR code, avaliação, mensagens automáticas) — corrigir copy antes de anunciar (item 1 da priorização). Demais prioridades: WhatsApp automático, widget "Precisa da sua atenção" no Início, filtros por status + "Trazer de volta" em Clientes, gráfico + exportar CSV no Financeiro, landings por segmento, link de assinatura de termos, venda de produto no checkout.

## Auditoria de segurança — 18/11/2026

**Veredito: sólido para o estágio.** Nenhuma vulnerabilidade crítica. Verificado no código: JWT HS256 c/ expiração, bcrypt cost 12, cookie httpOnly+secure, mensagens anti-enumeração no login/reset, password reset c/ hash+expiração+uso único, CORS restrito, CSP `default-src 'self'`, rate limit IP+auth, Zod em todas as procedures, guards de tenancy com membership real em TODOS os routers, Drizzle com parâmetros bindados (sem SQLi), audit logs completos.

**Achados de hardening (por prioridade):**
1. ✅ **CORRIGIDO 18/11:** `/api/push-debug` agora retorna 404 em produção (só funciona em dev).
2. 🟠 RLS no Supabase é DECORATIVO no fluxo atual: o backend conecta com service role (ignora RLS). A linha real de defesa são os guards no código (completos). Manter RLS como defesa em profundidade futura, mas não contar com ela.
3. 🟡 JWT stateless: logout não invalida o token e changePassword não encerra sessões antigas. Mitigação futura: versão de token/blacklist.
4. ✅ **CORRIGIDO 18/11:** `requestOrigin` agora valida contra allowlist (novo `server/lib/origin.ts`) — convites de equipe e reset de senha só geram links com origens conhecidas.
5. 🟡 `sameSite=None` no cookie de produção: risco CSRF baixo (tRPC usa POST JSON c/ preflight), mas endurecer validando Origin nas mutations ou usar Lax.
6. 🟡 `findClientByPhone` (público) revela se um telefone é cliente do salão — trade-off da feature; considerar rate limit dedicado.

## Auditoria técnica — 09/11/2026 (pré-handoff)

**Saúde geral: boa.** TODOs/FIXMEs praticamente zero, rotas legadas ativas (nenhuma página morta), check/test/build passando.

**Vulnerabilidades (`npm audit`): ✅ RESOLVIDO em 09/11** — era 46 (14 high), agora 21 (2 low, 19 moderate), todas dev-only/transitórias:
- 🔴 `zod < 4.6.6` (HIGH) — **corrigido** via `npm audit fix` (só lockfile, sem mudança no package.json). Validado: check + 104 testes + build.
- 🟡 Restantes: `vite` (dev-server only, não afeta produção — build é esbuild) e transitórias do typescript-eslint. Não usar `--force` (risco de breaking change sem ganho real).

**Dependências desatualizadas:** Radix UI ~1 versão atrás (21 pacotes), tRPC 11.17→11.26, Sentry 10→11 e @hono/node-server 1→2 (majors, exigem teste). Nenhuma emergência além do zod.

**Cobertura de testes: 69%** (stmts; meta 80%). 104 testes passando, concentrados em libs/validators — routers e componentes de tela sem cobertura. Débito registrado abaixo.

## Débitos técnicos conhecidos (não urgentes)
- `server/queries/salon.ts` ~900 linhas (limite 400) — quebrar em arquivos por domínio
- `consent.create` aceita `serviceId` no Zod mas a tabela não tem a coluna (campo morto) — **ganhou propósito:** implementar vínculo termo↔serviço quando fizer o fluxo de exigência de assinatura (checkbox "Exige termo" hoje só mostra selo no card)
- `financial.create` exige `clientId` mas o schema permite null
- 14 erros de lint pré-existentes (`PublicBooking.tsx`, `ProductFormDialog.tsx`, `FilaDoDia.tsx`, `EventCard.tsx` etc.) — regras `set-state-in-effect` e `no-non-null-assertion`; limpar quando tocar nesses arquivos
- Mesma melhoria de "busca sem resultado" de Serviços (`7df16e7`) provavelmente se aplica a Produtos/Profissionais/Clientes — padronizar quando tocar nelas

---

## Como testar local
`cd app && npm run dev` → `http://localhost:3000`
Validações rápidas: `npm run check` (type-check) · `npm run test` (104 testes) · `npm run build`

## Bloqueios
Nenhum.
