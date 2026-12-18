# Homologação local — antes de publicar (Etapa 5)

> **Atualização 18/12:** o Claude já executou as seções 1, 2, 3, 5 (menos notificação) e 6 pelo navegador automático e pelo servidor — todas ok (ver [plano-lancamento.md](plano-lancamento.md), Etapas 3 a 5). **O que sobra para o David:** (a) olhar o quadro de temas [evidencias/temas-2026-12-18.png](evidencias/temas-2026-12-18.png) e dizer se as cores agradam; (b) testar a notificação no próprio celular; (c) se quiser, repetir qualquer item abaixo. O resto da lista fica como roteiro de conferência.

> **Para:** David. **Onde:** http://localhost:3001 (servidor ligado ao banco de **teste** `studioflow-teste` — pode criar, apagar e bagunçar à vontade; os dados reais não são tocados).
> **Tempo estimado:** 30 a 40 minutos. Marque ✅ ou ❌ e anote o que estranhar.

**Contas de teste** (senha de todas: `SenhaTeste123`):

| Estabelecimento | Login | Link público |
|---|---|---|
| Barbearia com dados (seções 1 a 3) | `dono-fluxo.mxo2o08z@teste.example` | http://localhost:3001/agendar/barb-fluxo-mxo2o08z |
| Salão (temas rosa — seção 4) | `salao-homolog@teste.example` | http://localhost:3001/agendar/salao-homolog |
| Clínica (temas lilás — seção 4) | `clinica-homolog@teste.example` | http://localhost:3001/agendar/clinica-homolog |

A tela de Aparência só mostra os temas do tipo do estabelecimento — por isso uma conta para cada.

Os agendamentos de teste estão em **21, 22 e 31/12** — use a visão Semana/Mês para achá-los.

---

## 1. Agenda — horário ocupado (decisão de 14/12)

- [ ] Crie um agendamento para o Profissional Fluxo num dia livre, às 14:00.
- [ ] Tente outro agendamento para o **mesmo profissional, mesmo dia, 14:00**. O horário **não deve aparecer** na lista.
- [ ] Arraste outro agendamento do mesmo profissional para cima do das 14:00. Deve aparecer o aviso *"Este profissional já tem um atendimento das 14:00 às 15:00…"* e o card volta ao lugar.
- [ ] Agende às **15:00** (logo depois do das 14:00). Deve aceitar.
- [ ] Agende o **Outro Profissional** às 14:00. Deve aceitar.

## 2. Concluir atendimento e dinheiro

- [ ] Inicie um atendimento e toque **duas vezes rápido** em "Concluir". No Financeiro deve aparecer **um** lançamento só.
- [ ] Inicie outro e use **"Concluir com ajustes"** com R$ 80. No Financeiro, o lançamento mostra a comissão (40% = R$ 32) e o **Total Comissões** sobe.
- [ ] Em Financeiro → Comissões, o valor do Profissional Fluxo bate com o "Total Comissões" do topo.
- [ ] Lance um **reembolso** de R$ 20. O **Ganho líquido** cai R$ 20.

## 3. Link público

- [ ] Abra o link público no celular (ou com a janela estreita). Agende para um dia e horário livres. Deve confirmar.
- [ ] Escolha o horário **logo depois** de um atendimento existente (ex.: dia 22, 12:00). Deve aparecer **e** ser aceito.
- [ ] Domingo não oferece horários.

## 4. Cores e temas (o que mais muda visualmente)

Em **Configurações → Aparência do sistema**, troque o tema e olhe a agenda, o painel e o link público:

- [ ] **Doce (rosa, conta do salão):** botões rosa com **texto escuro**; textos rosa um pouco mais fortes. Agrada?
- [ ] **Vibrante** e **Elegante:** botões legíveis.
- [ ] **Lilás Suave, Lavanda e Luxo** (conta da clínica): o **Luxo** ficou um violeta um tom mais escuro. Agrada?
- [ ] Barbearia (preto/dourado/grafite): **sem mudança** perceptível.
- [ ] O botão de **excluir** (vermelho) ficou um pouco mais forte — tudo bem?
- [ ] A caixinha do **aceite LGPD** no link público agora tem borda visível.

> Se alguma cor não agradar, anote qual tema e onde — dá para ajustar o tom mantendo a leitura.

## 5. Itens que só dão para conferir no navegador

- [ ] **Ações em massa** no dia (Iniciar todos / Concluir todos / Cancelar todos): só afetam o que está filtrado e o total confere. *"Concluir todos" só aparece com o fechamento automático ligado em Configurações.*
- [ ] **Notificação** de novo agendamento: ative em Configurações, faça um agendamento pelo link público e veja se chega e abre o dia certo.
- [ ] **Troca de tema:** a logo e o ícone do StudioFlow **não** mudam de cor.

## 6. Teclado (opcional, 5 min)

- [ ] Na tela de login, use só **Tab** e **Enter**: dá para entrar. O olho "mostrar senha" é alcançável pelo Tab.
- [ ] No link público, abra a data com **Enter**: o calendário abre já num dia e as **setas** andam pelos dias.

---

## Depois da homologação — o que preciso de você

1. **Aprovar o commit** (um commit local agrupado com tudo desde 09/12).
2. **Aprovar o push** (sobe o código; a Vercel publica).
3. **Aprovar a migração 017 no banco de produção**, **depois** de fazer um backup novo no painel do Supabase. Ela fecha o acesso direto às tabelas pela chave pública (não apaga dados).
4. No painel do Supabase: desligar a Data API ou tirar `public` dos schemas expostos (passo manual).

Bugs que você achar entram na tabela da seção 6 de [plano-lancamento.md](plano-lancamento.md).
