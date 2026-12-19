# Planos e Precificação — StudioFlow

> **Data:** 18/12/2026 (substitui a proposta de 06/09/2026)
> **Função:** Referência única sobre precificação, planos e posicionamento
> **Status:** DECIDIDO pelo David em 18/12/2026. Preços podem ser ajustados depois após validar com donos de salão (trocar valor é simples).

---

## 1. Decisão

| Plano | Ícone | Profissionais | Preço mensal | Anual (2 meses grátis) |
|---|---|---|---|---|
| **Start** | Broto (`Sprout`) | 1 | R$ 39,90 | R$ 399/ano |
| **Pro** ⭐ (foco de venda) | Estrela (`Star`) | até 5 | R$ 69,90 | R$ 699/ano |
| **Premium** | Diamante (`Gem`) | até 10 (acima disso, sob consulta) | R$ 99,90 | R$ 999/ano |

Regras:
- **Tudo incluso em todos os planos** (agenda, financeiro, comissões, estoque, página de agendamento). A única diferença é o número de profissionais.
- **Teste grátis de 14 dias, sem cartão.** Não existe plano grátis permanente.
- **Sem fidelidade.** Cancela quando quiser.
- **Preço de fundador:** os primeiros salões mantêm o valor para sempre (quantidade a definir).
- **Troca de plano:** de 6 a 10 profissionais é o Premium. Quem está no Pro e tenta cadastrar o 6º profissional vê um aviso oferecendo a troca, sem perder dados. Acima de 10, sob consulta.
- **Lembrete automático no WhatsApp:** ainda não existe. Quando existir, entra no Pro e no Premium (concorrentes grandes cobram à parte).
- **Tema do segmento:** a escolha entre os 3 temas do segmento pode virar vantagem do Pro e do Premium (mecânica já pronta em `segment-palettes.ts` + `salons.settings`).

## 2. Por que mudou em relação à proposta de setembro

A proposta antiga (Grátis / Pro R$ 99 / Estabelecimento R$ 199) foi escrita antes da pesquisa de concorrentes:
- R$ 99 por até 5 profissionais ficava no nível de Avec e Trinks, que têm marketplace e pagamentos integrados; o StudioFlow não tem.
- Prometia WhatsApp no Pro, função que o app ainda não tem.
- O plano de R$ 199 vendia filiais, que o sistema não suporta.
- O plano grátis com limites exigia contadores e bloqueios e gerava suporte; os concorrentes desta faixa usam teste, não grátis permanente.

## 3. Mercado (pesquisa de 18/12/2026)

Fonte: `StudioFlow-02-concorrentes-precos.md` (material do Muse; preços das páginas oficiais, sujeitos a promoção).

| Concorrente | Preço (1–2 profissionais) | Observação |
|---|---|---|
| Trinks | R$ 110/mês (R$ 76 no anual) | marketplace; WhatsApp e nota são adicionais |
| Avec | R$ 99,90/mês (R$ 88,90 no anual) | pagamentos e IA no WhatsApp; add-ons |
| Booksy | R$ 99,99/mês + R$ 20 por agenda extra | marketplace |
| AgendyZap | R$ 39,90 (1), R$ 59,90 (até 5), R$ 119,90 (até 10) | lembrete no WhatsApp incluído |
| BarbeiroApp | a partir de R$ 29,90 | 1 profissional |
| AppBarber | R$ 79,90 | teste de 30 dias |
| Sistema Beauty | R$ 99 fixo | salão inteiro |

Posicionamento: abaixo de Trinks/Booksy para equipe, acima de agenda-only barata, justificado pela gestão completa, preço fixo simples, sem adicional escondido e sem fidelidade. Não competimos em marketplace.

## 4. Pendências

| # | Item | Status |
|---|---|---|
| 1 | Validar preços com 3–5 donos de salão | ⏳ recomendado antes de divulgar |
| 2 | Quantos salões terão preço de fundador | ⏳ a definir |
| 3 | Gateway de pagamento (Mercado Pago, Stripe ou Asaas) | ⏳ comparar taxas e recomendar |
| 4 | Imposto/nota fiscal da mensalidade | ⏳ conversar com contador |

## 5. Checklist de implementação (Etapa 7)

```
□ Tabela de assinaturas no banco (plano, status, início do teste, vencimento) — migration
□ Teste de 14 dias começa no cadastro do salão
□ Limite de profissionais por plano no servidor, com aviso de troca de plano
□ Tela de planos/preços e de assinatura dentro do app
□ Gateway + webhooks (pagamento aprovado, falhou, cancelado)
□ O que acontece quando o teste acaba ou o pagamento falha (bloqueio gentil, dados preservados)
□ Aviso por e-mail perto do fim do teste
□ Testes automatizados e plano de teste (TC-COB-xx)
```

---

> **Relacionado:** `docs/runbooks/estrategia-infra-escala.md` (custos de infra) e `docs/requirements/regras-de-negocio.md`.
