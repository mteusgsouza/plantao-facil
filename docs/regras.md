# Regras e decisões — Meu Plantão

Fonte única das regras de produto e das decisões já tomadas. Regras de código (quality gates, limites, estilização de
componentes) ficam no `CLAUDE.md`; contratos técnicos (assinaturas, seed, store) no `README.md`.

## Como manter este arquivo

- **Toda mudança que interfira com uma regra daqui exige revisar a regra no mesmo commit**: atualizar o texto, ou
  registrar a nova decisão e marcar a antiga como substituída. Nunca deixar código e regra divergindo.
- Mudança que contraria uma regra sem pedido explícito do usuário: pare e pergunte antes de implementar.
- Cada regra tem um id (`P-03`, `U-07`…) para ser citada em commits, briefs e revisões.
- Decisões revertidas não são apagadas: vão para [Decisões substituídas](#decisões-substituídas) com o motivo.
- Ideias para depois ficam em [Horizonte de melhorias](#horizonte-de-melhorias).

---

## Produto e marca

- **M-01** Nome: **Meu Plantão** (antes "Escala"). Usado no manifest, título das páginas e `BrandLogo`.
- **M-02** Logo: calendário metade dia (âmbar `#ffb347`) e metade noite (marinho `#24306e`), com cruz médica branca
  no centro, sobre fundo `#eef2ff`. Fontes em `assets/brand/`; PNGs e favicon gerados por
  `node scripts/build-icons.mjs` (nunca editar os PNGs à mão).
- **M-03** Versão pequena (≤ 48px, favicon) é simplificada: sem estrelas, cruz e argolas mais grossas.
- **M-04** A marca aparece sempre via `common/BrandLogo` (login `xl`, sidebar `md`, header mobile `sm`, navbar da
  landing `md`).
- **M-07** Tela de entrada (`/login`): a logo é o destaque, grande no centro de uma órbita com sol (âmbar) e lua
  (marinho), seguida do nome, da frase "Seus plantões, trocas e folgas num lugar só" e de três linhas do que o app faz.
  No celular as formas de entrar ficam num painel embaixo; no desktop, coluna à direita. O painel abre com "Entrar com
  Google" (primeiro), "ou" e "Entrar com e-mail"; este troca o conteúdo do painel, na mesma rota, com "Voltar": entrar,
  criar conta, confirmar e-mail, esqueci a senha e nova senha (A-27). Nas telas de e-mail, no celular, as três linhas
  do que o app faz saem de cena. Nada de celular/SMS na tela.
- **M-08** Landing page em `/` (pública; logado vai direto ao calendário, A-08): navbar fixo com âncoras
  (Funcionalidades · Para o gestor · Como funciona · Sua agenda; no celular num menu lateral), hero com a frase da
  marca (M-07) sobre o fundo animado `common/AnimatedBackdrop` (o mesmo do login; parado com movimento reduzido),
  funcionalidades, seção de destaque com os benefícios para o gestor, 3 passos de facilidade, "Sua agenda" e CTA final.
  A landing diz que se entra com o Google ou com e-mail e senha ("sem senha" vale só para o Google; A-27), e o bloco
  "Por que pedimos sua conta Google" deixa claro que o Google é opcional.
  Usar **sozinho, sem grupo** (P-09; pedido do usuário em 2026-12-07) aparece no hero ("Use sozinho ou com a sua
  equipe"), no cartão "Sua equipe ainda não usa o app?", no 3º passo e em "Visível só para você".
  Todo botão de ação diz "Usar grátis" (ou "Criar meu grupo grátis") e leva a `/login`. Textos simples, sem termo
  técnico ("planilha", não "CSV"; "quem está de plantão", não "lotação"). A seção "Sua agenda" fala em tom positivo:
  conciliar plantão e vida pessoal, cadastrar compromissos, conectar com o Google Agenda (pedido do usuário em
  2026-12-01; a integração existe desde a Fase 9, A-18) e que os dados pessoais só o próprio usuário vê.
  Para a verificação de marca do Google: o selo do hero diz "Meu Plantão · grátis para equipes de saúde" e o texto
  logo abaixo começa com "O Meu Plantão é um aplicativo gratuito…" (nome e finalidade em texto visível, renderizados
  no servidor); "Sua agenda" traz o bloco "Por que pedimos sua conta Google" com link para a Política; title e
  description de `/` citam "Meu Plantão" e a finalidade. A Política tem a seção "Dados de usuário do Google" em
  subseções fixas (quais dados/escopos, como usamos, armazenamos, compartilhamos, retenção e exclusão, Uso Limitado). Textos em
  `views/landing/landingContent.ts` e nas seções.
- **M-05** Cores da marca na UI (H-02, substitui a decisão anterior de manter azul/índigo): marinho `#24306e` e âmbar
  `#ffb347` da logo (M-02). **Claro:** `--primary`, `--brand`, `--sidebar-primary` = marinho (texto branco sobre ele,
  12,2:1), `--accent` = âmbar bem suave com texto marinho (10,8:1), anel de foco marinho médio (5,6:1). **Escuro:**
  `--primary`, `--brand` = âmbar com texto marinho (6,8:1; âmbar sobre o fundo 10,7:1), anel âmbar, fundos com leve
  tom marinho. Tudo por tokens em `globals.css`; os únicos hex ficam em `src/lib/ui/theme.ts` (`theme_color`: marinho
  `#24306e` no claro, `#0b0f1a` no escuro = `--background`) e em `public/offline.html` e
  `supabase/templates/*.html` (estáticos). Pares de texto novos ≥ 4,5:1 (AA). Cores semânticas de turno/status (`tone-*`, `--grp-*`) não mudaram.
- **M-06** "Escala" continua sendo usado quando significa escala de plantão (aba do menu, "Escala do grupo",
  onboarding). Só a marca mudou.

## Linguagem e textos

- **L-01** UI em pt-BR, frases curtas e naturais.
- **L-02** **Sem jargão interno em texto para o usuário** (inclusive para o gerente e em `aria-label`). O termo
  antigo para plantões em sequência e "turma" **não são usados em lugar nenhum do projeto**: nem na tela, nem em
  `aria-label`, comentários, JSDoc, nomes de teste (`describe`/`it`), seed ou docs. Diga o que acontece: "plantões
  emendados", "emendar", "24h seguidas", por exemplo
  "Você vai emendar com seu plantão diurno: 24h seguidas, de seg 07h até ter 07h." (`doubleWarning` em
  `lib/schedule/doubles.ts`). Identificadores de código em inglês (`double*`, `findDoubles`, `DoubleFlag`,
  `doubleSummary.ts`…) podem ficar: são nomes, não o termo em português.
- **L-03** Intervalos que cruzam dias sempre com **dia da semana + hora** no início e no fim. Nunca só "07h → 07h".
- **L-04** Avisos dizem a consequência concreta (com qual plantão, quantas horas, de quando até quando) antes de
  pedir confirmação; o botão de confirmar repete o essencial ("Aceitar as 24h").
- **L-07** **Término sempre visível** (decisão do usuário em 2026-12-08): o assistente de escala, a revisão e o resumo da escala (cartões de Minhas escalas, Mais) dizem quando o plantão termina: "Plantão das 07h às 19h", "das 20h às 08h do dia seguinte", "Plantão de 24h: das 20h às 20h do dia seguinte"; resumo da escala "24x72 · 24h, das 20h às 20h do dia seguinte". Nunca "20h–20h". Helpers: `dutyWindow`/`dutyPhrase` em `lib/schedule/dutyWindow.ts`, `patternSummary`.
- **L-08** **Simples de usar, mesmo que complexo por dentro** (pedido do usuário em 2027-01-01: "se for muito complexo as
  pessoas não vão querer usar"). Cada tela pergunta **uma coisa só**; o que é opcional fica recolhido; antes de salvar, a tela
  **mostra o resultado** (dia, lugar e cor) em vez de explicar; e aviso só aparece quando algo **parece errado**, com o
  conserto num toque (`common/FixHint`). Confusão não se resolve empilhando texto. Enganos que o app pega no cadastro de
  escala e na troca (`lib/schedule/wizardChecks.ts`, `lib/personal/swapOutcome.ts`): Noturno com horário de manhã (ou o
  contrário) → "Usar 18h30"; escala em dias digitada como horas (5x2, 6x1) → "Usar dias da semana"; nome de escala que já
  existe → "Mudar a escala MOV"; dia de pagar em outro turno → "Usar 18h30–06h30".
- **L-05** O selo compacto "24h" no calendário é permitido (é visual, não frase).
- **L-06** Troca pessoal na linguagem de quem dá plantão (decisão do usuário em 2026-12-08, revista em 2027-01-01): na
  tela nada de "plantão que você recebe" / "passou adiante". Quem troca um plantão **paga** em outro dia. Diga **"Trocar
  plantão"**, **"Plantão que você não vai fazer"**, **"Em que dia você vai pagar este plantão?"** e, no dia livre,
  **"Trazer um plantão para este dia"** / **"Qual plantão você quer trazer para este dia?"**. Antes de registrar, **"Vai
  ficar assim"** (`SwapOutcome`): os dois dias com **todos** os plantões da pessoa, lugar e cor, e o que acontece com cada um
  ("Você não vai: outra pessoa faz", "Você vai, continua igual", "Você vai, pagando a troca"). Motivo (pedido do usuário em
  2027-01-01): num dia com dois plantões, a pessoa trocou o lugar errado e só percebeu no calendário. Pelo mesmo motivo, no
  painel de um dia com mais de um plantão o botão diz o lugar (**"Trocar MOV"**), e a mensagem de sucesso repete o resultado
  ("MOV de sáb, 09/01: outra pessoa faz. Você paga em seg, 04/01.") com **"Desfazer"** ali mesmo. Colega e anotação ficam
  recolhidos em "Com quem foi ou anotação (opcional)". **Com quem trocou é opcional** e quem aparece na troca é um **"colega"**, nunca "contato" (pedido do usuário em
  2027-01-01: a pessoa achava que era um contato do celular): "Com quem você trocou? (opcional)", "Não informar" (o padrão),
  "Adicionar colega", "Colegas de troca". Sem nome, a tela não inventa um: o cartão diz só **"Plantão trocado"** (em vez de
  "Trocado com Ana") e o resumo, "outra pessoa faz". Depois, cada dia mostra a outra ponta: "Você paga em seg, 04/01" e "Você paga aqui o plantão de
  sáb, 09/01" (o horário só aparece junto se for diferente do outro plantão). Os erros do banco seguem o mesmo vocabulário. Em docs e
  código os termos técnicos (`given`/`received`, "recebido") continuam.

## Domínio: plantões e escalas

- **P-01** Plantão de 12h: diurno 07–19 (sol, tom `day`), noturno 19–07 (lua, tom `night`). Turno é derivado da hora
  de início vs `dayStart/nightStart` do grupo, e **quem começa até 2h antes do turno já é daquele turno** (pedido do
  usuário em 2027-01-01): num grupo 07h/19h, início das 05h às 16h59 é diurno e das 17h às 04h59 é noturno, então
  06h30–18h30 é diurno e 18h30–06h30 é noturno. Vale para todo grupo e escala pessoal, no app (`periodAt` em
  `lib/schedule/generate.ts`) e no banco (`period_at`, A-28): as duas contas mudam juntas. No plantão avulso (extra,
  dia de pagar a troca), mudar o início acerta o turno sozinho (`withStart`).
- **P-02** Escala = regra recorrente (`anchorStart`, `dutyHours`, `cycleHours`, ou dias fixos); os plantões são
  instâncias geradas a partir da regra. Nada é gerado antes da âncora. Trocar a regra desativa a anterior e remove só
  os plantões futuros dela. Quando a troca vem de um pedido (G-05), a regra só é aplicada na **aprovação** do
  gerente. Nos grupos reais (A-11) o banco guarda só a regra e cada aparelho gera os plantões; só o plantão que **mudou
  de mãos** é gravado (`shift_overrides`, A-14), vence o gerado e **continua existindo mesmo se a regra mudar depois**
  (trocar a regra remove só os futuros que nunca tiveram troca). Desde 2026-12-08 o banco também **apaga** esses
  futuros gravados que só tinham status (folga ou folga desfeita) ao trocar ou encerrar a regra
  (`prune_ended_pattern_overrides` em `20261220000000_pattern_change_cleanup.sql`); ficam os que mudaram de mãos, têm
  falta/atestado, troca pessoal ou pedido pendente de troca ou de folga. No estado local (cliente) os plantões ficam
  materializados a partir das regras do banco.
- **P-03** Cadastro de escala: no 12x36 pergunta "Você trabalha hoje ou amanhã?"; se o plantão de hoje já passou, e nos ciclos
  acima de 48h, pergunta "Quando é seu próximo plantão?" ("Amanhã", "Depois de amanhã"…). O conceito de "turma" foi removido. Em
  "Outra escala" a pessoa dá **horas** de plantão e de folga: a folga é obrigatória e as duas somam pelo menos 24 h (menos
  que isso é escala em dias, como 5x2, digitada no lugar errado). Ciclo que não fecha em dias inteiros (12x48) alterna o
  horário, e o turno, a revisão e o resumo da escala dizem os dois ("das 07h às 19h e depois das 19h às 07h do dia
  seguinte, alternando"; `scheduleWindow`).
- **P-04** Usuário pode estar em vários grupos; calendário pessoal unifica todos **e as escalas pessoais (P-09)**, e
  conflito/disponibilidade cruza todos os grupos e escalas pessoais.
- **P-05** Conflito = sobreposição real de horário (não "mesmo dia"). Descanso mínimo (`minRestHours`) só gera aviso,
  não bloqueia. Em grupo real o **banco** confere a sobreposição ao aceitar uma troca ou um extra, olhando as regras da
  pessoa em TODOS os grupos **e escalas pessoais** (mais os plantões trocados e os extras aceitos); o cliente só antecipa o
  aviso. Plantão de escala pessoal passado adiante (`given_away`, P-09) não conta. **Cadastrar ou mudar uma escala
  pessoal nunca bloqueia por sobreposição**, só avisa (P-09); no assistente, só escala de grupo que bate com outro grupo
  não salva.
- **P-06** `originalUserId` nunca muda; `assignedUserId` é quem está com o plantão. Toda transferência fica em
  `Shift.history` (`swap`, `cover`, `undo`, `return`, `extra`, `leave`).
- **P-07** Status contam para lotação/agenda só se `scheduled` ou `swapped`. Falta → `absent`, atestado →
  `medical_leave`, folga aprovada → `day_off` (tom `off`, "Folga"). Em grupo real, falta e atestado são registrados
  por pessoa/gerente (V-06, A-15): plantão com falta, atestado ou folga **não entra em troca** (nem como oferecido) e
  o pedido de troca pendente dele expira; falta/atestado **continua bloqueando sobreposição** de horário (P-05,
  igual ao app), folga não.
- **P-08** Horário flexível por pessoa: a escala guarda o próprio horário de início e a duração, que podem fugir do
  padrão do grupo (quem tem dois empregos faz, por ex., 19h–07h num e 07h30 ou 08h–20h no outro). No passo Turno,
  "Outro horário" oferece atalhos (início do turno do grupo, +30 min e +1h: 07h, 07h30, 08h, 19h, 19h30, 20h),
  campo livre e duração (6/8/12/24h ou livre), com o resumo "Plantão das 07h30 às 19h30". **Diurno e Noturno também
  ajustam o início** (pedido do usuário em 2026-12-07, grupo e escala pessoal): o campo "Começa às" já vem com o início
  do grupo (07h/19h) e aceita outro (ex.: 19h30), mantendo a duração. O **turno vem sempre do horário** (P-01), nunca do
  cartão marcado: Noturno com 06h30 avisa e oferece 18h30 (L-08). Os cartões mostram a **janela real** do
  plantão conforme a escala (Noturno "19h–19h" numa 24x72) e o resumo marca "(24 h)", para ninguém escolher 24x72
  achando que é um noturno de 12h (caso real de 2026-12-07). Só bloqueia sobreposição
  real de horário (P-05); intervalo curto entre empregos é só aviso.
- **P-09** **Escala pessoal** (pedido do usuário em 2026-12-07; A-22): dá para cadastrar a própria escala **sem entrar em
  grupo**. A pessoa pode ter **várias** (até 20; ex.: dois empregos), cada uma com **nome**, cor e turnos, com o mesmo
  assistente e comportamento de uma escala de grupo, só que **sem lotação, sem colegas e sem escala do dia**. Cada escala
  pessoal é um grupo oculto `kind = 'personal'` (sem código de convite, só a pessoa, gerente que faz plantão); ele nunca
  aparece como grupo (seletor de grupo, Grupo, Membros, gerente). O que vale: mudar a regra **direto**, sem aprovação
  (`set_personal_schedule`); **remover** a escala, um botão só ("Remover escala") que pergunta o
  motivo e diz o que acontece (pedido do usuário em 2027-01-01: "Encerrar" e "Excluir" lado a lado não diziam a diferença):
  **"Não trabalho mais aqui"** (o padrão; botão "Tirar próximos plantões"; `end_personal_schedule`: os plantões passados
  ficam, os futuros somem, P-02) ou **"Cadastrei errado, quero apagar tudo"** (botão vermelho "Apagar tudo";
  `delete_personal_schedule`, apaga também o histórico; única opção se a escala já não tem próximos plantões); **folga** e **falta/atestado** diretos, sem aprovação
  (`set_personal_day_off`; V-06 vale só para o dono; folga só em plantão que ainda não começou); lembretes (N-01, N-02) e
  Meu mês; **férias** (pedido do usuário em 2026-12-07; período guardado e pintado no calendário em 2026-12-08): o
  **período** (primeiro e último dia, uma escala ou todas, até 120 dias) é gravado em `personal_vacations` (só o dono vê) e,
  na mesma transação, vira folga direta em todos os plantões de regra que começam nele (`mark_personal_vacation`, tudo
  ou nada; períodos da mesma pessoa **não se sobrepõem**; período sem plantão também vale). "Desfazer folgas do
  período" (`undo_personal_vacation`) tira as folgas e apaga os períodos que cabem inteiros no intervalo, na mesma
  escala. Em "Marcar férias" no cartão da escala (Minhas escalas) e na tela Pedidos de quem não tem grupo, onde as férias
  já marcadas aparecem em lista (tocar leva o período ao formulário). **No Meu calendário todo dia do período tem fundo
  próprio** (tom `vacation`, `data-vacation` na célula; fundo leve + filete no topo, sem cantos arredondados), com ou sem plantão, para a
  quantidade de dias ficar clara; a Legenda tem "Férias" e o painel do dia mostra "Férias de 10/12 a 24/12 · 15 dias"; **extra
  pessoal** (pedido do usuário em 2026-12-07): um plantão avulso que a pessoa marca numa escala pessoal (dia, turno,
  início e duração 6/8/12/24h; `add_personal_extra`), que entra no calendário, nos lembretes e na sobreposição (bloqueia
  como P-05) e sai com "Tirar extra" (`remove_personal_extra`; o plantão recebido em troca só sai desfazendo a troca).
  **Painel do dia** (tocar num dia do Meu calendário): cada plantão da escala pessoal traz as mesmas ações do detalhe
  (trocar, folga, falta/atestado, tirar extra) e todo dia tem "Marcar extra" para quem tem escala pessoal, na forma
  enxuta de C-14. O
  que **não** existe: pedido de troca, convite ou pedido de extra, oferta, pedido de folga, pedido de entrada e outros
  membros (guardas no banco, A-22). **Pedidos só com grupo de equipe** (pedido do usuário em 2026-12-07): quem só tem escala pessoal não vê
  nenhuma tela de pedir (`/pedidos`, `/pedidos/folga/nova`, `/pedidos/extra/nova`, `/trocas/nova` passam por
  `TeamOnlyGate`); a aba Pedidos continua na navegação (lá aparecem também os pedidos de entrada pendentes) e mostra o
  que dá para fazer direto: "Marcar férias" e "Entrar em um grupo". **Troca pessoal:** não há colega no app para aceitar, então a pessoa **registra** a
  troca e, **se quiser**, diz com qual **colega** foi (nome livre ≤ 60, cor e ícone de conjunto fechado; só dela; tabela
  `personal_contacts`). Não informado ou apagado depois, `contact_id` fica nulo e nenhum nome aparece (A-29). O plantão
  que passou adiante vira `given_away` (apagado "Trocado com Fulano" ou "Plantão trocado", C-10; fora de sobreposição e
  lembretes) e, se houve
  contrapartida, ela informa o plantão **recebido**, que entra como plantão da escala pessoal.
  **Troca sempre tem contrapartida** (decisão do usuário em 2026-12-08): trocar é trocar o dia do plantão com alguém,
  então o plantão recebido é **obrigatório** (sem "só passei o meu"), cai no **mesmo mês civil** do plantão passado
  adiante (fuso America/Sao_Paulo; o seletor de dia fica restrito ao mês e o banco recusa fora dele) e tem **dia, turno,
  início e duração** (6/8/12/24h) ajustáveis, com os mesmos campos de "Marcar extra"; sobreposição continua bloqueando
  (P-05). **Dois caminhos, conforme o dia tocado** (pedido do usuário em 2027-01-01), num só diálogo
  (`RegisterSwapDialog`): (1) **dia de plantão** → "Trocar plantão" no cartão (ou no detalhe): o plantão já vem escolhido
  e a pergunta é em que dia ela vai pagar; (2) **dia sem plantão pessoal** (com ao menos um plantão pessoal ativo no mês)
  → "Trazer um plantão para este dia": ela escolhe qual plantão do mês traz (de qualquer escala pessoal; ele entra na
  mesma escala) e o dia tocado é o de pagar. A **visão de lista** também tem "Trocar plantão", sem nada fixo: ela escolhe
  o plantão (ativos de hoje em diante) e depois o dia de pagar. Nos três, o horário e a duração já vêm iguais aos do
  plantão trocado ("Mudar horário" abre turno, início e duração; outro turno gera aviso, sem impedir) e "Vai ficar assim"
  aparece antes de registrar (L-06).
  Trocas antigas sem recebido continuam exibidas e se desfazem (`undo_personal_swap`).
  Sem aceite e sem antecedência mínima (T-05 não vale); `undo_personal_swap` volta tudo. **"Desfazer troca"** fica
  no detalhe e no painel do dia, tanto no dia do plantão recebido quanto no do passado adiante (C-10; pedido do usuário em
  2027-01-01; `components/personal/UndoSwapButton`). **Sobreposição no cadastro só
  avisa** (decisão do usuário em 2027-01-01): criar ou mudar uma escala pessoal salva sempre, mesmo batendo com outra
  pessoal ou com um grupo. Motivo: quem cadastrou errado, ou tem duas escalas, precisa conseguir corrigir o horário de uma
  sem ser barrado pela outra. Continua bloqueando o plantão avulso: aceitar troca ou extra em grupo (V-08), marcar extra
  pessoal e registrar troca pessoal (P-05). Ao ser **aprovado num grupo**, o app avisa da sobreposição, pelo
  nome da escala pessoal, e oferece "Tirar próximos plantões" da pessoal com um toque (nada automático); no assistente de escala de
  grupo, "Usar {escala pessoal}" preenche o rascunho. Onboarding: terceira opção **"Só minha escala"**. "Se a pessoa
  entrar num grupo, a escala dela vai ser a que definir no grupo; se estiver sozinha, a escala solo dela."
  **Várias escalas ao mesmo tempo** (decisão do usuário em 2026-12-08): quem já está num grupo também pode manter
  escalas pessoais (ex.: outro hospital que não usa o app), e quem começou sozinho pode entrar ou criar grupos depois;
  as escalas de grupo e as pessoais convivem e são independentes. O onboarding **não é escolha exclusiva**: o texto diz
  "Você pode ter mais de uma escala. Comece por uma; depois adicione outras em Mais › Minhas escalas." (G-06 diz onde).
  O termo **"Escala pessoal" fica** (o usuário quis manter), só com explicação melhor onde aparece. Na
  revisão, o assistente mostra qual escala ou grupo bate e em quantos dias, e diz que dá para salvar e acertar depois em
  Minhas escalas (`OverlapAlert`). Mudar a escala não desfaz trocas registradas (P-02); se houver
  alguma de hoje em diante, a revisão avisa. No passo do turno, o aviso de que todas as datas batem só aparece em escala de **grupo**, onde impede
  salvar (L-08). **Cada visita ao assistente abre limpa** (2027-01-01): as escolhas feitas numa escala
  nunca aparecem ao abrir outra; depois de salvar, voltar não reabre o assistente (A-26).

## Plantões emendados

- **D-01** Plantões emendados = plantões ativos do mesmo usuário em sequência sem intervalo (fim == início), em qualquer grupo.
  Duração = sequência contínua inteira (24h, 36h…).
- **D-02** Aceitar extra ou troca que forma plantões emendados sempre mostra aviso no cartão e pede confirmação (L-02 a L-04).
- **D-03** No calendário os plantões emendados aparecem como chip compacto "24h" na célula (sem selo sobreposto).
- **D-05** Plantão de **24h ou mais** (duração do `startsAt`→`endsAt`, não o `period`) aparece como "24h", nunca como Diurno/Noturno (decisão do usuário em 2026-12-08): rótulo "24h", horário com dia da semana e hora nas duas pontas (L-03: "ter 20h a qua 20h"), ícone de relógio no lugar de sol/lua e, no calendário, o mesmo selo compacto "24h" dos plantões emendados (C-01, D-03). `period` continua no dado. Helpers em `lib/schedule/shiftTurn.ts` (`isFullDayShift`, `shiftTurnLabel`, `shiftTimeLabel`, `shiftWhenLabel`); componentes `shift/TurnIcon` e `shift/FullDayChip`.
- **D-04** **Privacidade entre hospitais:** o gerente vê só o selo "24h seguidas" (`DoubleFlag`) e "pode emendar
  com outro plantão" (seção "Podem emendar plantões"). O grupo, o turno e o horário do outro plantão só aparecem quando o vizinho é do mesmo grupo dele.
- **D-05** No cadastro, a emenda entre grupos aparece como resumo neutro ("Em 8 dias você emenda com seu diurno no
  grupo X").

## Trocas, desfazer e pedir de volta

- **T-01** Fluxo de troca: A escolhe o plantão e o colega B; o app lista os plantões de B em que A está disponível; A
  marca as datas que aceita cobrir; B aceita escolhendo uma data, ou recusa. Aceita → os dois viram `swapped`. Em grupo real o pedido existe no banco (`swap_requests`): B é avisado na hora pelo servidor (N-06) e o vê na caixa de trocas, e **o aceite é uma única transação** (T-07).
- **T-02** Desfazer (`undo`): só troca direta aceita cujo último evento, nos dois plantões, é ela. Aceitar reverte os
  dois.
- **T-03** Pedir de volta (`return`): pede a quem está hoje com o plantão, oferecendo contrapartida; aceitar devolve
  só esse plantão.
- **T-04** Todo pedido (troca, desfazer, devolver) precisa de aceite do outro lado e de **mensagem obrigatória** (a
  troca comum também: antes era opcional; o banco recusa pedido sem mensagem). `NegotiationNotice` aparece antes de
  enviar. Não vale na escala pessoal (P-09): lá a pessoa só registra a troca, sem pedido nem aceite.
- **T-05** Antecedência mínima `Group.minChangeNoticeHours` (padrão 48h, editável pelo gerente): só dá para pedir
  se faltar **mais** que isso. Plantão passado ou já iniciado nunca. Botão desabilitado sempre com explicação. Em grupo
  real o banco exige isso **também no pedido de troca comum** e **de novo no aceite** (vale para todos os plantões
  que mudam de mãos); a tela já esconde os plantões e datas que não passam. O mock local (só lógica pura) não exige antecedência na troca comum.
- **T-06** A cadeia de transferências é visível só para quem está nela e para o gerente do grupo. No banco isso é
  RLS: `shift_transfers` só entrega a cadeia a quem aparece nela (e ao gerente); `shift_overrides` é legível pelos
  membros do grupo (a lotação precisa de quem está com o plantão) mas **sem o dono original**. Quem está fora da
  cadeia vê o plantão como se sempre tivesse sido de quem está com ele (sem histórico).
- **T-07** Aceite transacional (grupos reais, `accept_swap`): trava o pedido e os plantões, revalida o dono **atual**
  de cada plantão, a antecedência (T-05), as regras de desfazer (T-02) e devolver (T-03), a sobreposição real da pessoa
  que recebe cada plantão em qualquer grupo (P-05) e só então grava os plantões alterados e os eventos da cadeia. Se
  qualquer verificação falha, nada é gravado. Aceitar invalida os outros pedidos pendentes que envolvam os mesmos
  plantões (viram `expired`). Pedido pendente cujo plantão já começou também expira (`expire_swap_requests`, chamada
  por toda RPC, a cada sincronização e a cada minuto no `pg_cron` (SQL em `supabase/cron/`, A-17); quem pediu é avisado de que expirou). Em desfazer e devolver, quem recebe o
  pedido é a outra pessoa da troca / quem está com o plantão hoje. Erros do banco chegam em pt-BR e aparecem em aviso.
- **T-08** Dados locais antigos: trocas, pedidos e alterações de plantão feitos **localmente em grupo real** nunca
  foram vistos pelo colega e não são migrados; ao sincronizar, o app os descarta (o banco manda). O mesmo vale, desde a
  Fase 6, para **faltas, atestados e pedidos de folga locais de grupo real** (decisão da Fase 6: descartados, não
  migrados; o gerente nunca os viu e a regra de tempo/antecedência do banco não os valida). Desde a Fase 7, **extras e ofertas de extra locais de grupo
  real também são descartados** (A-16).

## Pedidos de folga e extra

- **E-01** Membro pede folga ou se oferece para extra; gestor aprova vendo o impacto na lotação. Pedido de folga:
  plantões do próprio membro, de um só grupo, que **ainda não começaram** (sem exigir a antecedência de T-05) e sem
  pedido de troca ou de folga pendente. Em grupo real (A-15) a aprovação é transacional (`decide_leave`): revalida dono,
  status e início de cada plantão, grava `day_off` e expira os pedidos de troca pendentes desses plantões; se um plantão
  já começou ou mudou de mãos, nada é gravado e o gerente recusa o pedido. O gerente pode decidir o próprio pedido (como
  em G-05). Folga aprovada não é desfeita pelo app. Na escala pessoal (P-09) a folga é **direta**, sem pedido nem
  aprovação, e pode ser desfeita (`set_personal_day_off`).
- **E-02** Extra do gerente convida só quem está de folga e disponível; sem `inviteUserIds` convida todos os livres.
  Vagas preenchidas pelos primeiros a aceitar. Em grupo real (E-04) o app resolve "todos os livres" no cliente, com
  o que o gerente já enxerga, e manda ao banco a lista explícita de convidados. O atalho "Extra" da escala do grupo (gerente) aparece só em turno
  abaixo do mínimo que **ainda não começou** (`slotStarted`); turno passado ou em andamento não convoca extra.
- **E-03** Pedidos ficam em `/pedidos` (abas Trocas · Folgas · Extras); o gestor usa `/gerente/pedidos`.
- **E-04** Extra em grupo real (Fase 7, A-16). **Criar** (`create_extra`): só gerente do grupo; dia, turno e 1–10 vagas; o
  banco calcula início e fim pelos horários e fuso do grupo; convidados são pessoas que **fazem plantão** no grupo
  (gerente só de gestão não); turno que já começou não vira extra. **Aceitar** (`respond_extra`) é uma transação: só
  convidado, com o turno ainda não iniciado, vaga livre (o extra é travado: os aceites nunca passam do número de
  vagas) e **sem plantão sobreposto em qualquer grupo** (P-05). Emenda (D-02) só avisa na tela; compromisso pessoal
  nunca bloqueia (V-04). Recusar vale também depois de aceitar, até o turno começar, e devolve a vaga. Só a própria
  pessoa responde por si. **Cancelar**
  (`cancel_extra`): só o gerente, só extra **aberto** (ainda com vaga e antes de começar); quem já tinha aceitado deixa
  de ter o plantão; extra preenchido não é cancelado pelo app. **Oferta do membro** (`create_extra_offer`): pessoa que
  faz plantão no grupo escolhe turnos futuros em que está livre; o gerente decide (`decide_extra_offer`, transação):
  aprovar cria o plantão extra da pessoa (1 vaga, já aceito), revalidando início e sobreposição; se algum turno
  aprovado não vale mais, nada é gravado e o gerente aprova só os livres. Aprovação parcial → `partially_approved`.
  **Extra não é trocável nem recebe falta ou folga** (só o plantão de regra); quem desistir recusa o extra. O convite, o extra preenchido ou cancelado, a oferta e a decisão geram avisos no servidor (N-06).

## Gerente e lotação

- **G-01** Lotação por turno: escalados × mínimo. `ok` ≥ mín; `warn` = mín − 1; `critical` ≤ mín − 2.
- **G-02** Não existe "Ver como: Membro/Gerente" (removido em 2026-12-07, junto com os dados de exemplo): a visão
  segue o papel da pessoa (gerente ativo) no grupo ativo (`effectiveViewAs`, `src/lib/viewAs.ts`). Quem não é gerente
  vê, nas telas do gerente, só a explicação "Elas são para o gerente do grupo" (`ManagerGate`).
- **G-03** Relatório com contadores por pessoa e exportação CSV. Em grupo real os contadores (faltas, atestados,
  folgas) saem dos plantões mesclados do snapshot (`monthlyStats`, cliente): o gerente recebe as faltas/atestados de
  todo o grupo (RLS de `shift_absences`) e o membro só as dele em "Meu mês". Não há view `monthly_stats` no banco: os
  plantões não são gravados (A-14) e o cálculo depende da geração das regras, que já está no cliente.
- **G-04** Entrar num grupo exige informar a escala e a **aprovação do gerente** (ter escala não exige grupo, P-09: o
  onboarding oferece entrar num grupo, criar um grupo ou "Só minha escala", sem ser escolha exclusiva: quem já usa o app entra num grupo
  (código de convite) ou cria um por **"Adicionar escala"** em `/escala/adicionar` (G-06), sem refazer perfil e permissões). Enquanto pendente a pessoa não é
  membro ativo (`GroupMember.status = 'pending'`): sem plantões, fora das listas de membros/lotação, e vê
  "Entrada aguardando aprovação" no calendário e em Pedidos (que também mostra a mudança de escala pendente,
  pois os dois contam no badge de Pedidos). Recusar remove o pedido de entrada. O aviso não tem botões: quem decide é o gerente
  de verdade. O pedido (A-10) fica em `group_join_requests` com a escala desejada (`jsonb`); o gerente decide em
  `/gerente/pedidos?tab=escalas` (`decide_join_request`) e, aprovado, o banco já cria a regra de escala da pessoa
  (A-11). O onboarding leva o grupo do convite ao assistente
  (`&group=<id>`), que o enxerga mesmo sem a pessoa ser membro (o link `join=1` vale com ou sem `from=onboarding`:
  "Adicionar escala › Entrar num grupo" termina em `/escala/nova?join=1&group=<id>&code=<código>`); "Criar grupo" cria o grupo de verdade
  (`createGroup`), com a pessoa como gerente, e segue com o grupo novo (a escala dela é aplicada direto, G-05).
- **G-05** O membro ativo pode **pedir mudança de escala** a qualquer momento (e quem ainda não tem escala no grupo
  faz o "cadastro" pelo mesmo caminho); o gerente aprova ou recusa (com motivo opcional). Até a aprovação a escala
  antiga continua valendo. Novo pedido no mesmo grupo cancela o pendente anterior. O **gerente** que muda a própria
  escala no grupo que gerencia aplica **direto**, sem pedido. Em grupo real (A-11) isso vale no banco: `request_pattern` aplica direto para o
  gerente que faz plantão e cria o pedido (`pattern_requests`) para o membro; o gerente decide com
  `decide_pattern_request` e o dono cancela com `cancel_pattern_request`. Gerente "só gestão" não tem escala. Escala
  **sem grupo** (P-09) não passa por pedido: é direta.
- **G-06** Onde mudar e adicionar escalas (pedido do usuário em 2026-12-08): **Mais** tem, logo abaixo do perfil, o bloco
  **"Minhas escalas"** (`common/MySchedulesCard`): lista TODAS as escalas da pessoa (cada grupo de equipe com a regra
  atual, ex.: "12x36 · 07h–19h", "Sem escala cadastrada", "Aguardando aprovação" ou "Só gerência"; cada escala pessoal
  com nome, cor, regra e o selo "Escala pessoal · só você vê") e o botão **"Adicionar escala"**; tocar numa escala abre
  `/escala#escala-<id>`, já rolando até o cartão dela. `/escala` se chama **"Minhas escalas"** e explica: "Você pode ter
  várias escalas ao mesmo tempo: as dos grupos que usam o Meu Plantão e escalas pessoais para lugares que não usam o
  app." Ordem: lista única (grupos, depois pessoais), "Adicionar escala", colegas de troca. Cartão de grupo: escala atual,
  pedido pendente (com "Cancelar pedido") e o botão que abre `/escala/nova?group=<id>`; o gerente decide em
  `/gerente/pedidos?tab=escalas`. Cartão de escala pessoal (P-09): editar (`/escala/nova?personal=<id>`), férias,
  "Remover escala" (P-09) e ajustes; os colegas de troca vêm no fim da tela. **"Adicionar escala"** (`/escala/adicionar`) oferece três opções com
  explicação: **Escala pessoal** ("Para um lugar que não usa o Meu Plantão. Você mesmo cadastra e ajusta; só você
  vê." → `/escala/nova?personal=new`), **Entrar num grupo** ("Com o código de convite que o gerente passou. O gerente
  aprova sua escala." → `/escala/nova?join=1&group=…&code=…`) e **Criar um grupo** ("Para gerenciar a escala de uma
  equipe." → `createGroup`, depois o assistente de escala, ou Membros se a pessoa só gerencia). Os estados vazios
  (calendário do grupo sem grupo, assistente sem escala) levam a "Adicionar escala", nunca ao `/onboarding`, que fica
  só para o primeiro acesso.
- **G-07** O papel no grupo vem da **origem**: quem **cria** o grupo é gerente (`createGroup` grava `role: 'manager'`);
  quem **entra por convite** é membro (`requestPattern` com `kind: 'join'` cria `member` pendente, e aprovar só ativa,
  sem mudar o papel). O gerente promove ou rebaixa em `/gerente/membros` (`setMemberRole`). Em produção é esse papel,
  no grupo ativo, que define a visão (G-02). No banco (A-10): `create_group` grava o criador como `manager`,
  aprovar entrada grava `member`, e `set_member_role` só aceita gerente do grupo e recusa deixar o grupo sem gerente.
- **G-08** Cada grupo tem um **código de convite** (`Group.inviteCode`, ex. `UTI-4821`, `PS-3170`, `MOV-2026`;
  gerado no servidor por `create_group`: iniciais + 4 dígitos aleatórios, único). No onboarding o código (qualquer
  caixa/espaços, ou um link que termine nele) é procurado no Supabase (`find_group_by_invite`, que só devolve nome,
  cor, horários, nº de membros e gerente); só grupos reais têm código (não há grupo de exemplo).
  **Código desconhecido não acha grupo**: "Nenhum grupo com esse código. Confira com o gerente." e "Pedir para
  entrar" fica desabilitado. O link de convite é `<origem>/onboarding?code=<código>`, que já preenche o código.
  **Convite por link** (pedido do usuário em 2026-12-08): o botão "Convidar" fica em Grupo (`/grupo`) para **qualquer
  membro** de grupo de equipe, além de Membros do gerente (`components/common/InviteDialog`: copiar o link ou, no
  celular, "Enviar convite" pela folha de compartilhar). Quem abre o link sem sessão faz login (Google ou e-mail, A-27) e o código
  **não se perde** (`/login?next=/onboarding?code=…`; `postLoginPath` mantém o `next` do onboarding mesmo no primeiro
  acesso). Com o grupo achado, o onboarding mostra "Seu convite é para o grupo X" e **pula o passo do grupo** (vai de
  "Você" para "Permissões"; Voltar volta para "Você"); o assistente de escala já vem com o grupo. A entrada continua
  dependendo do gerente (G-04). Código inválido ou ainda sendo procurado: segue pelo passo do grupo, como antes.
- **G-09** **Gerente só de gestão** (pedido do usuário em 2026-12-01): cada vínculo tem `onDuty` (faz plantão no
  grupo). Membro comum sempre faz plantão; só gerente pode ter `onDuty: false` ("Só gestão"). Ao criar o grupo o
  onboarding pergunta "Você também faz plantão neste grupo?" (padrão "Não, só vou gerenciar"); só gestão pula o
  Google Agenda e o cadastro de escala e termina em "Grupo pronto" (convidar a equipe / ir ao painel). Quem só
  gerencia fica fora de candidatos e convites de extra, colegas para troca/transferência/devolução, contagens do
  relatório, aviso de escala não cadastrada e seletor de grupo do assistente; continua gerente em todo o resto e
  aparece em Membros com o selo "Só gestão". Muda depois em `/gerente/membros` (na própria linha; ligar leva ao
  cadastro de escala, desligar com escala ativa pede confirmação e tira os plantões futuros locais). Rebaixar a
  membro volta a fazer plantão. No banco: `group_members.on_duty`, `create_group(..., p_on_duty)` e
  `set_my_on_duty` (só o próprio vínculo, só gerente; desligar também desativa a regra ativa dele no grupo e cancela
  pedido pendente). Rebaixar (`set_member_role`) não mexe em regras. Não se aplica ao grupo pessoal (P-09): o dono é
  sempre gerente e faz plantão (trigger `guard_personal_members`).

## Privacidade

- **V-01** Agenda pessoal é privada e **invisível para os outros**: ninguém vê nada dela, nem o gerente, e ela não
  deixa ninguém "indisponível" para colegas ou gerente (convite de extra, datas livres na troca, candidatos). Serve
  só ao próprio usuário (ver V-04).
- **V-07** Quem vê o quê no extra (grupo real): os membros do grupo leem o extra (dia, turno, vagas, observação) e **quem
  aceitou** (a escala do grupo mostra); **quem foi convidado e quem recusou** só o gerente e a própria pessoa veem
  (RLS de `extra_assignments`). Ofertas de extra (`extra_offers`) só a pessoa e os gerentes do grupo (aprovada, a
  observação dela não passa para o extra criado). Gerente de outro
  grupo e quem não é do grupo não veem nada. Quem está livre ou ocupado, para o convite, nunca revela o motivo (outro
  grupo, compromisso pessoal; V-01, D-04): o app só usa o que o gerente já vê nos grupos dele, e o banco recusa o aceite
  de quem tem plantão sobreposto em outro grupo sem dizer qual.
- **V-04** Compromisso pessoal **nunca bloqueia** (decidido em 2026-12-01): criar ou aceitar troca, extra,
  transferência, devolução, folga ou escala. Antes de aceitar/confirmar, o próprio usuário vê um aviso de que tem
  outro compromisso no mesmo horário (com nome e horário, L-03/L-04) e decide. Vale para eventos criados no app e
  trazidos do Google Agenda.
- **V-05** Google Agenda (integração opcional, **só leitura**, ligada pelo usuário em Mais › Notificações › Preferências;
  A-18; decisão do usuário em 2026-12-06): o app **importa** os eventos da agenda principal do Google (só título,
  horário e dia inteiro; sem convidados, descrição nem local) para a agenda pessoal (`calendar.events.readonly`, o
  **único** escopo de agenda), para a pessoa não cadastrar tudo à mão e o app avisar de conflito com plantão. Ficam
  visíveis só para o usuário (V-01) e são usados só para mostrar e avisar (V-04). **O app não escreve nada no Google**:
  plantões vivem só no app (fonte única) e os avisos vêm do próprio app (push e sininho, N-01/N-02). Evento importado
  é **só leitura no app** (não se edita nem exclui; muda-se no Google; o app também não cria evento com origem
  Google). O consentimento é **incremental**: o login pede só os escopos básicos e "Conectar com o Google" pede o de
  agenda. Quem entra com e-mail e senha também pode conectar: o Google escolhido é ligado à conta atual (A-18),
  sem trocar de usuário. O refresh token fica cifrado no servidor (Vault), nunca no navegador. Conectado = importando (sem opções);
  sincroniza a cada 15 min ou em "Sincronizar agora". **Desligar** (confirmação simples) apaga os eventos importados e o
  token e o revoga no Google, sem tocar na agenda do Google; **revogar** o acesso no Google faz a integração virar
  "desconectada" com aviso na próxima sincronização (até 15 min), sem quebrar o app. Escopo e uso descritos na
  Política (V-03).
- **V-08** **Escala pessoal só o dono vê** (P-09, A-22): a escala pessoal, os plantões dela, folgas, faltas, atestados,
  trocas e **colegas de troca** são visíveis só para a própria pessoa (RLS por dono e `is_group_member` de um grupo de
  uma pessoa só): nem o gerente de um grupo em comum. Ela não deixa ninguém "indisponível" para colegas ou gerente (V-01),
  mas **bloqueia** o aceite de troca ou extra em grupo **sem dizer o motivo** ao gerente ou ao colega (V-07, D-04): o
  aceite falha para a pessoa com o aviso de que ela já tem plantão no horário. Colegas de troca são dado que o usuário
  digita sobre terceiros: só nome livre, cor e ícone (a pessoa não deve incluir dado sensível além do nome), só o dono
  vê, pode editar e apagar; nada vai para notificação de terceiros. Política e Termos descrevem (V-03).
- **V-02** Membro comum não vê nada sobre plantões emendados de colegas (D-04).
- **V-06** **Falta e atestado são dado de saúde sensível** (LGPD art. 11). Quem vê o **tipo** (falta ou atestado) e a
  **observação**: só a própria pessoa e os gerentes do grupo. Colegas comuns veem o plantão apenas como **"Ausente"**
  (e a lotação desconta), nunca "atestado" nem a nota. Na escala do grupo a situação aparece **escrita** junto do nome
  (ex.: "ausente", "folga"; o gerente e a própria pessoa veem "falta"/"atestado"), não só em cinza ou no tooltip. No banco: `shift_overrides.status` guarda só `absent` (falta
  OU atestado) e `day_off`; o tipo e a nota ficam em `shift_absences`, com RLS só da pessoa e dos gerentes do grupo
  (gerente de outro grupo não vê). Folga aprovada aparece aos colegas como "Folga"; motivo, observação e nota do
  gerente ficam em `leave_requests` (só a pessoa e os gerentes). **Sem upload de arquivo de atestado** em grupo real:
  só o tipo e uma observação curta (≤ 500); não há campo de anexo (dado de saúde). Quem registra,
  corrige ou remove: a pessoa (do plantão que está com ela) e qualquer gerente do grupo (de qualquer membro). Regra de
  tempo: **falta só depois que o plantão começa; atestado a qualquer momento**. Antes do início, "Falta" aparece
  visivelmente travada, com o motivo na própria opção (pedido do usuário em 2027-01-01: parecia que o botão não funcionava). Plantão
  ausente ou de folga não pode receber outro registro. Na escala pessoal (P-09) só o dono existe e registra, com as
  mesmas regras de tempo, e os textos dizem "Só você vê este registro", sem citar gerente nem colegas. O aviso de falta/atestado vai aos gerentes (ou à pessoa, se o gerente registrou) e **nunca diz o tipo**: só "Ausência registrada" (N-07).
- **V-03** Páginas legais públicas: `/privacy-policy` (Política de Privacidade, LGPD) e `/terms-of-service` (Termos de Uso),
  em `https://meu-plantao.mateusgsouza.com.br/…`, sem login (fora de `PROTECTED_PREFIXES`), estáticas, linkadas na
  landing, no login e em Mais. São exigidas pela verificação da marca no Google OAuth. Contato e data ficam em
  `views/legal/legalInfo.ts`. Descrevem os dois logins (A-27): com Google (nome, e-mail, foto) e com e-mail e senha
  (e-mail, senha só como hash no Supabase, nome informado), e o Resend como operador do envio de e-mails. **Devem ser revisadas no mesmo commit** sempre que mudar o que o app coleta ou os
  escopos do Google (ex.: a integração com o Google Agenda, V-05 e A-18, já está descrita; a escala pessoal e os contatos
  pessoais, P-09 e V-08, também). Texto sem
  revisão jurídica. O usuário autorizou (2026-12-01) ajustar regras, Termos e Política sempre que uma mudança exigir,
  sem pedir antes. Landing e páginas legais nunca se contradizem: a landing só promete o que a Política descreve
  (ex.: Google Agenda conforme V-05).

## Notificações

- **N-01** Lembrete de plantão diurno: véspera às 20h (opções 21h, mesmo dia 05h, desligado).
- **N-02** Lembrete de plantão noturno: mesmo dia às 15h (opções 12h, 17h, desligado).
- **N-03** Janelas de silêncio: horário de sono do usuário (padrão 22:00–07:00) + silêncio pós-noturno (07h–14h do dia em
  que sai de um noturno; opcional, ligado por padrão). Lembrete que cair numa janela vai para o último horário permitido
  antes dela (ou, no pós-noturno, para o fim da janela se ainda for antes do plantão). Nunca depois do início do plantão
  nem no passado.
- **N-04** Pedidos e convites: envio imediato, salvo em janela de silêncio (adiado para o fim dela). Exceção: **urgente**
  (o plantão ou turno envolvido começa em menos de 12h) e o usuário permite urgentes.
- **N-05** Toda notificação de pedido/troca/extra respeita o silêncio. A fonte de verdade do cálculo é
  `src/lib/notifications/computeSendAt.ts` (Vitest); o servidor tem o porte em SQL (`notif_event_send_at`,
  `notif_reminder_at`; pgTAP `notifications_send_at.test.sql` espelha os casos do Vitest). Mudou uma regra de horário →
  mude os dois no mesmo commit.
- **N-06** Entrega (Fase 8, A-17). Os lembretes (N-01, N-02) incluem a **escala pessoal** (P-09; plantão `given_away`
  fica de fora); ela não gera outros avisos (não tem pedidos). Em grupo real as notificações **nascem no servidor, na mesma transação do evento**
  (triggers), para a pessoa certa: pedido de entrada e de mudança de escala (gerentes) e a decisão (a pessoa); pedido de
  troca, de desfazer e de devolução (o alvo), aceite, recusa e expiração (quem pediu); pedido de folga (gerentes) e
  decisão (a pessoa); falta/atestado registrado pela pessoa (gerentes) ou pelo gerente (a pessoa); convite de extra
  (convidados), extra preenchido (gerentes e quem aceitou) e cancelado (quem aceitou e quem ainda não respondeu); oferta
  de extra (gerentes) e decisão (a pessoa). Quem fez a ação não é avisado de si mesmo, e terceiros não recebem nada. O
  app lê as suas já vencidas (`send_at <= now()`) no snapshot (sininho e lista) e marca como lidas por RPC; **Push (Web Push, VAPID)** é opt-in por aparelho em Mais ›
  Notificações › Preferências; o envio é a Edge Function `dispatch-notifications`, chamada a cada minuto pelo `pg_cron`.
  No iPhone só funciona com o app na Tela de Início (iOS 16.4+); a tela explica. Lembretes de plantão (N-01, N-02) são
  gerados de hora em hora pelo servidor para os próximos 3 dias (regras + trocas + extras aceitos; ausente, folga,
  passado e cancelado ficam de fora), de forma idempotente; quando a escala ou a preferência muda, o lembrete ainda não
  enviado é reagendado ou removido na execução seguinte.
- **N-07** Privacidade dos avisos. O texto do aviso (que aparece na tela bloqueada) só traz o que o destinatário já vê no
  app: nunca o tipo de uma falta (V-06: "Ausência registrada"), nem observações, nem motivo de atestado. As preferências
  (sono, lembretes, urgentes, pós-noturno) ficam em `notification_prefs` (só o dono lê), as inscrições de push em
  `push_subscriptions` (só o dono lê; as chaves nunca voltam ao navegador). A Política de Privacidade (V-03) descreve o
  push: endpoint do navegador, o que é enviado e como desligar.
- **N-08** Pedido de permissão (decisão de 2026-12-08). O navegador **nunca** pede permissão de notificação na carga da
  página: só no toque em "Ativar avisos", no convite da casca do app (`AppPrompts`, acima do conteúdo) ou em Mais ›
  Notificações › Preferências. O convite explica o porquê (lembrete do plantão, trocas e extras com o app fechado; o
  aviso mostra só o que já está em Notificações, N-07) e aparece só quando o aparelho pode receber push, ainda não está
  inscrito e o navegador não bloqueou (`shouldOfferPush`, `src/lib/notifications/pushPrompt.ts`). "Agora não" e
  desligar os avisos em Preferências são lembrados no aparelho (`localStorage`) e o convite não volta; as Preferências
  continuam sempre disponíveis. Um convite por vez: o de instalar (A-25) vem antes.

## Calendário e visual

- **C-01** Cor do chip = grupo; ícone sol/lua = turno (calendário pessoal). Escala pessoal (P-09): a cor é a que a
  pessoa escolheu para ela, e a legenda/filtro mostra o nome da escala. Na grade do mês o chip é **só ícone** (turno +
  marca de status), sem horário (decisão do usuário em 2026-12-08): horário e detalhes ficam na lista, no painel do dia
  e no cartão do próximo plantão. Exceção (D-05): plantão de 24h ou mais usa o selo compacto "24h" em vez do sol/lua.
- **C-02** Hoje = célula inteira contornada, sem círculo no número.
- **C-03** Rodapé do dia: barra de 3px com um segmento por atividade.
- **C-04** Mobile-first (375px), sem rolagem horizontal, alvos ≥ 44px, claro e escuro.
- **C-05** Checkbox/radio nativos proibidos (lint); usar `common/SelectableRow` ou `OptionCard`.
- **C-06** Tema: o usuário escolhe **Sistema** (padrão, segue o aparelho), **Claro** ou **Escuro** em "Mais"
  (`common/ThemePicker`). Escuro é a classe `.dark` no `<html>` (next-themes), salva no aparelho; a barra do
  navegador/PWA acompanha o tema escolhido. Controles nativos seguem o tema via `color-scheme`.
- **C-07** Prévia que não é escolha (ex.: grupo achado pelo convite) não parece opção solta: mostra o estado
  ("Grupo encontrado", destaque `--brand`) e diz qual botão confirma.

- **C-08** Calendário: trocas recebidas e convites de extra ficam num bloco só, "Para você responder" (com
  contagem), em linhas compactas de mesmo peso: ícone do tipo, o que é, quando e botões pequenos (36px visíveis,
  44px de toque). Troca abre `/pedidos` ("Responder"), porque exige escolher data; extra aceita/recusa ali mesmo.
- **C-09** Plantão já começado: "Você está de plantão · até 19h · faltam 4h20". Nunca "em andamento" nem
  "Próximo plantão" para um plantão em curso (`lib/schedule/shiftHeadline`).
- **C-10** Plantão que a pessoa **passou adiante** (troca, cobertura, devolução ou troca desfeita; ela está na cadeia
  entregando o plantão e hoje ele é de outra pessoa) continua aparecendo no calendário pessoal, **só para exibir**:
  chip apagado (tracejado, cinza, ícone do turno + mini-ícone de troca, `data-state="given-away"`) na grade e na
  lista, e no painel do dia o cartão discreto "Trocado com Ana" / "Coberto por Ana" / "Devolvido para Ana" (troca pessoal sem colega: "Plantão trocado"; sem
  ações; na **escala pessoal** o painel do dia traz **"Desfazer"** dentro do cartão, com confirmação, pedido do
  usuário em 2027-01-01). Não entra em horas, "Meu mês", próximo plantão, disponibilidade, sobreposição, lotação nem em listas de
  plantões negociáveis. Se a pessoa tem outro plantão no mesmo dia, a célula mostra só o dela (o apagado fica no
  painel). Privacidade (T-06): só aparece o que passa pela própria cadeia da pessoa (`lib/schedule/givenAway`).
- **C-11** Férias (P-09; pedido do usuário em 2026-12-08): todo dia de um período de férias da pessoa tem fundo próprio na grade do mês do Meu calendário (token `--tone-vacation`, `data-vacation=start|middle|end|single` na célula, claro e escuro; fundo leve do tom + filete de 3px no topo, formando uma faixa contínua na semana, sem cantos arredondados — decisão do usuário em 2026-12-08), inclusive dias sem plantão; vence o fundo normal, não o dia selecionado. Legenda: "Férias". Painel do dia: "Férias de 10/12 a 24/12 · 15 dias" + "Dia de férias: não dá para marcar plantão.". **Férias bloqueiam plantão novo** (pedido do usuário em 2026-12-08: o período serve para a pessoa não marcar plantão nele): no dia de férias o painel esconde "Marcar extra", "Trazer um plantão para este dia" e "Quero fazer extra neste dia"; os diálogos de extra e de troca recusam dia de férias (`vacationBlockError`); o banco também recusa (gatilho `extra_shifts_personal_vacation` em `20261218000000_personal_vacation_guard.sql`, que cobre extra pessoal e plantão da troca). Vale o período da mesma escala ou o de todas. **Alterar férias** (pedido do usuário em 2026-12-08): o painel de um dia de férias tem "Alterar férias", e a lista "Férias já marcadas" do diálogo de férias abre o mesmo formulário: mudar o primeiro/último dia ou "Excluir férias" (vermelho, com confirmação: o período sai e as folgas dele voltam a ser plantão). Mudar as datas é uma transação só (`change_personal_vacation`, `20261219000000_personal_vacation_change.sql`): tira a folga dos plantões que saem, muda o período e dá folga nos que entram (`vacationChangePlan`); com as mesmas datas, salvar ainda dá folga nos plantões do período que estão sem (ex.: a escala mudou depois das férias). Mudar a escala pessoal já aplica as férias marcadas: os plantões novos que caem no período viram folga logo depois de salvar (`vacationGaps` em `savePersonalSchedule`; se falhar, o aviso diz que a escala foi salva e as férias não).
- **C-12** Ano inteiro (pedido do usuário em 2027-01-01): o Meu calendário tem três visões, **Mês**, **Ano** e **Lista**. "Ano"
  mostra os 12 meses pequenos de uma vez (2 colunas no celular, 4 no desktop; `calendar/MiniMonth`), com setas de ano em
  ano (`MonthSwitcher unit="year"`), o total do ano e o de cada mês (a mesma conta de "Meu mês": folga, falta e atestado
  não contam; `schedule/yearOverview`). Dia com plantão tem o fundo suave da cor da escala e a barra do rodapé (C-03);
  folga aprovada fica só com a barra apagada; férias têm o fundo próprio (C-11); hoje é contornado (C-02). Compromissos
  pessoais ficam fora: a visão é da escala. Os dias são pequenos demais para tocar (C-04), então **o mês inteiro é o
  botão** e abre a visão Mês nele. O filtro de escala vale nas três visões.
- **C-14** **Painel do dia enxuto** (pedido do usuário em 2027-01-01: "tá muita informação"). Nada se repete: a data fica só no
  título, a emenda é uma linha discreta ("24h seguidas, de … até …", sem caixa nem selo no cartão) e o horário da troca só
  aparece se for diferente. Cada plantão da escala pessoal mostra a ação mais usada ("Trocar plantão", ou "Trocar MOV" se o dia tiver mais de um) e guarda as outras
  em **"Mais"**; "Desfazer" da troca fica dentro do cartão. Em dia que já tem plantão, as ações do dia (trazer um plantão,
  extra, compromisso) ficam num botão só, **"Adicionar"**; em dia livre elas aparecem abertas, porque não há o que competir
  com elas. O detalhe do plantão continua com todas as ações à vista. `common/ActionMenu`, `ShiftCard compact`.
- **C-13** A prévia do assistente de escala mostra um calendário só, com setas para **qualquer mês** (`previewMonthShifts`).
  A conferência de coincidências continua nos próximos dois meses, e o aviso diz isso.

## Arquitetura e processo

- **A-01** Fase 0 (mock só front-end, `src/lib/mock/`) **aprovada pelo usuário em 2026-12-01** como primeira versão do
  layout. Fases 1 (Auth Google + perfil) e 2 (grupos, membros, papéis e convites no Supabase, A-10) concluídas.
  Fase 3 (escalas nos grupos reais, A-11), Fase 4 (agenda pessoal, A-13), Fase 5 (trocas, A-14), Fase 6 (faltas, atestados e folgas, A-15) e Fase 7 (extras, ofertas de extra, lotação e relatório com dados reais, A-16) e Fase 8 (notificações no banco, lembretes e Web Push, A-17) e Fase 9 (Google Agenda, A-18; desde a 9b só leitura) concluídas. Os componentes do mock são a base: nada é jogado fora; telas trocam o mock por dados reais aos poucos.
- **A-02** Telas validadas no mock antes do backend.
- **A-03** Fluxo de trabalho: Opus planeja/revisa, subagentes Sonnet escrevem o código com briefs autocontidos;
  paralelismo só em pastas disjuntas.
- **A-04** Persistência do mock em `localStorage` com versão (`escala-mock-vN`): mudou o formato do estado → suba a
  versão (hoje `escala-mock-v12`, que descartou os estados salvos com dados de exemplo). **Uma chave por usuário logado** (`escala-mock-vN:<uuid>`, `ownerStorage.ts`): quem
  entra com outra conta no mesmo navegador não vê os dados da anterior, e sair **não apaga** nada (trocas, faltas, atestados, folgas e extras de grupo real e compromissos pessoais ficam na conta, A-13 a A-16); ao voltar, a pessoa encontra os seus. O estado só é lido depois de saber quem está logado.
  Falha de rede não conta como saída. Dados da antiga chave única ficam com a primeira conta que entrar.
- **A-05** PWA: manifest + ícones + service worker `public/sw.js` com **push** (A-17) e **offline seguro** (H-03). Abordagem: sw.js
  escrito à mão (sem serwist: o necessário é pequeno e evita plugin de build), com política em `public/cache-policy.js`
  (testada, `src/lib/pwa/cachePolicy.test.ts`). Cache só de `/_next/static/**`, ícones e `/offline.html`; navegação vai à
  rede e, sem rede, mostra a página offline em pt-BR. **Nunca** cacheia HTML de página logada, `/api/**`, `/auth/**`, RSC
  nem respostas do Supabase (aparelho de plantão pode ser compartilhado e são dados de saúde/escala). Cache versionado
  (`CACHE_VERSION`), `activate` apaga versões antigas. O registro com `?offline=1` é feito só em produção
  (`ServiceWorkerRegister`); em dev o worker só trata push. O push registra o mesmo arquivo. Sem uso offline dos dados:
  ver a escala exige internet.
- **A-06** Testes rodam sempre no fuso `America/Sao_Paulo` (fixado em `vitest.config.mts`), igual em qualquer
  máquina e no CI.
- **A-07** Backend: **Supabase** (decidido em 2026-12-01, comparado com Neon). O login (Google e e-mail e senha,
  A-27) é o Supabase Auth; o do Google usa o provedor Google (credenciais OAuth do Google Cloud; `access_type=offline` para guardar o refresh token do Google
  Agenda). Motivo: o app depende de peças que o Supabase já traz juntas: RLS para a privacidade, `pg_cron` a cada
  minuto para as notificações, Edge Functions/webhooks para o sync com o Google Agenda e Storage para atestados. Neon
  exigiria montar auth, cron, storage e jobs à parte. Plano gratuito pausa após 1 semana sem uso (só afeta dev).
- **A-08** Auth e sessão (Fase 1): login com Google pelo Supabase Auth (`signInWithOAuth`, `access_type=offline`,
  `prompt=consent`, volta em `/auth/callback`, que troca o código pela sessão em cookies) ou com e-mail e senha (A-27,
  direto no navegador, sem passar pelo callback). Nos dois casos segue para `/onboarding` no
  primeiro acesso (`profiles.onboarded_at` vazio) ou para a página pedida (`?next=`, só caminhos internos) /
  `/calendario`. `src/proxy.ts` (o antigo middleware no Next 16) renova a sessão a cada requisição e faz a checagem
  otimista: rotas do app, `/onboarding` e `/escala/**` sem sessão → `/login?next=…`; `/` (landing, M-08) e `/login`
  com sessão → calendário. Quem protege os dados é o **RLS** (`profiles`: cada um lê e edita só o próprio; coberto
  por teste pgTAP em `supabase/tests/database/profiles_rls.test.sql`). O app usa só a chave publicável; a chave
  secreta/service role nunca vai para o código. "Sair" em Mais encerra a sessão e volta ao login.
- **A-09** Migração gradual do mock: nome, e-mail e foto do usuário logado vêm do perfil real (`withProfile` em Mais
  e no onboarding; a foto é a do Google ou a enviada pela pessoa, A-30). Conta sem nome (e-mail e senha) fica **sem nome, nunca com o e-mail** (o e-mail é privado e os
  colegas veem o nome): o passo "Você" do onboarding começa vazio e o nome é obrigatório para seguir, gravado em
  `profiles.full_name`; grupos e escalas dos grupos reais vêm do Supabase (A-10, A-11); compromissos pessoais vêm do Supabase (A-13, inclusive os importados do Google, A-18); notificações e preferências de aviso de quem tem sessão vêm do banco (A-17); extras e ofertas de extra de grupo real vêm do banco (A-16); trocas de grupo real vêm do banco (A-14). **A
  pessoa logada começa limpa**: sem grupos, escalas, plantões, pedidos, compromissos e notificações
  (`createEmptyState` em `mock/emptyState.ts`: só a pessoa logada, sem nome, que vem do perfil); não há grupos nem
  pessoas de exemplo (A-21). O servidor renderiza o mesmo estado limpo (sem grupos piscando) e o grupo
  ativo é sempre um grupo **de equipe** do qual a pessoa participa (`effectiveActiveGroupId`); as escalas pessoais (P-09)
  vêm no mesmo snapshot (`mergePersonal.ts`) mas ficam fora de `groupsForUser` e das telas de grupo.
- **A-10** Grupos reais (Fase 2): `groups`, `group_members` (só ativos) e `group_join_requests` no Supabase
  (`supabase/migrations/20261202000000_groups.sql`), com RLS: só membro vê o grupo e os membros; quem pediu entrada vê
  o grupo e o próprio pedido; o gerente vê os pedidos e edita só as colunas de configuração (grant por coluna; código
  e criador não mudam). Toda escrita passa por RPCs `security definer` (`create_group`, `request_join`,
  `cancel_join_request`, `decide_join_request`, `set_member_role`). Nome e foto dos colegas vêm de `group_people()`;
  o RLS de `profiles` continua só-dono (e-mail e silêncio são privados). O store do mock continua sendo a fonte da UI:
  `src/lib/groups/` busca o snapshot remoto (ao abrir, ao voltar o foco e a cada 60 s) e o mescla por função pura
  (`mergeRemote`); grupo real tem `Group.remote`, e o usuário logado vira `u1` dentro do mock (nome e foto vêm do perfil, `mergeUsers`). Trocas vieram para o banco na Fase 5 (A-14), faltas, atestados e folgas na Fase 6 (A-15), extras na Fase 7 (A-16) e notificações na Fase 8 (A-17). Testes pgTAP
  em `supabase/tests/database/groups_rls.test.sql`.
- **A-11** Escalas reais (Fase 3, `supabase/migrations/20261205000000_schedules.sql`): o banco guarda a **regra**, não os
  plantões. `schedule_patterns` (uma regra ativa por pessoa e grupo; a anterior fica inativa) e `pattern_requests`
  (pedidos de mudança de quem já é membro; um pendente por pessoa/grupo) com RLS: membro ativo lê as regras do grupo
  (o calendário do grupo e a lotação precisam), pedidos só o dono e o gerente; nada de um grupo vaza para outro. Escrita
  só pelas RPCs `security definer` `request_pattern`, `decide_pattern_request`, `cancel_pattern_request`, além de
  `decide_join_request` (aprovar cria a regra a partir da escala do pedido; escala inválida de pedido antigo não
  impede a entrada) e `set_my_on_duty` (G-09). O jsonb do `PatternDraft` (camelCase) é validado no banco; sem
  `anchorStart` vale o início de hoje em America/Sao_Paulo. **Cada aparelho gera os plantões** das regras ativas com
  `generateShifts` (ids `sh_<regra>_<yyyyMMddHH>`, janela de A-12) em `mergeRemote`
  (`src/lib/groups/mergeSchedules.ts`): todos do grupo veem os plantões de todos. Extras
  continuam locais (a mesclagem preserva os `extra`); trocas vêm do banco (A-14); faltas, atestados e folgas, também (A-15). Regra desativada (trocada, ou gerente que deixou de fazer plantão) guarda `ended_at`: o app busca também as inativas com `ended_at` na janela de geração e gera só os plantões que **começam antes** dele (os passados ficam, os futuros somem, P-02); plantões da regra nova que se sobreponham a esses passados não são gerados. Os plantões só são gravados quando mudam de mãos (A-14). **Migração dos
  dados locais:** na primeira mesclagem, a regra ativa local de quem faz plantão num grupo real, sem regra nem pedido
  no banco, é enviada uma única vez por `request_pattern` (gerente aplica direto; membro vira pedido pendente) com
  aviso discreto; até o envio dar certo a regra local é preservada, e falha não é reenviada na mesma sessão.
  Testes: `schedules_rls.test.sql` (pgTAP) e `mergeSchedules`/`migrateLocal` (Vitest). Desde a A-22, `groups.kind`
  distingue `team` de `personal` e `invite_code` é nulo no grupo pessoal (constraint `groups_invite_code_kind`).
- **A-12** **"Hoje" é o relógio real** (substitui o hoje fixo do mock): todo "agora" do código passa por `src/lib/clock.ts`
  (`now()`; testes fixam com `setClock`, e `src/test/setup.ts` fixa em `SEED_NOW` = 2026-12-01 09:00). O `now` do store
  (`useNow`, `src/lib/useNow.ts`) atualiza a cada minuto e ao voltar o foco; no servidor e na hidratação vale um valor fixo
  (o Next 16 com `cacheComponents` proíbe `new Date()` ao pré-renderizar) e só passa ao relógio real quando `hydrated`;
  telas que guardam mês/dia no estado inicial montam esse estado só depois de hidratar. **Dá para ver a escala em qualquer
  mês, passado ou futuro** (pedido do usuário em 2027-01-01). O app abre com a janela padrão (`schedule/window.ts`: do
  começo do mês anterior até max(hoje, âncora) + 4 meses) e a amplia conforme a pessoa navega. Toda tela que mostra um
  período chama `useShiftRange(de, até)` (`mock/useShiftRange.ts`, regra em `mock/shiftRange.ts`): para a frente os
  plantões são gerados na hora, sem limite e sem rede; para trás o snapshot é buscado de novo desde o começo daquele
  **ano** (`fetchStart`), porque trocas, faltas, folgas, extras, compromissos e regras encerradas só existem no banco, e
  nada é gerado antes do que foi buscado (`RemoteSnapshot.since`). Enquanto o ano antigo não chega, a tela avisa
  (`RangeNotice`) em vez de parecer "sem plantões", e o CSV do relatório fica desligado. Férias (C-11) e o detalhe do
  plantão (data no id) ampliam a janela do mesmo jeito. A janela ampliada vale só na memória: o aparelho guarda a padrão
  (`toStored`). As consultas que crescem com o período são paginadas (`allRows`; o PostgREST corta em 1000 linhas sem
  avisar). Pedidos e notificações continuam na janela padrão. Nada aparece antes do início da escala. Os dados do seed (fixture de teste) têm datas fixas em torno de
  `SEED_NOW` (nov/2026–fev/2027) e servem só de fixture dos testes (`src/test/`, Vitest): a UI nunca os carrega (A-21).
- **A-13** Agenda pessoal na conta (Fase 4, `supabase/migrations/20261205020000_personal_events.sql`): `personal_events`
  (`id`, `user_id` = quem criou, `title` ≤ 120, `starts_at`, `ends_at` > início, `all_day`, `note` ≤ 500, `source`
  `manual`|`google`; a Fase 9 usa `google`, A-18) com RLS **só do dono** para ler, criar, editar e apagar (V-01): colega e gerente do
  mesmo grupo não veem nada. O app só grava as colunas de conteúdo (grant por coluna): `user_id` é o do token e `source` é
  sempre `manual`; desde a Fase 9 o app também só edita e apaga os `manual` (A-18). Nenhuma função `security definer` lê a tabela, e `group_people` continua sem tocá-la. O snapshot traz os
  compromissos que terminam desde o começo da janela de A-12 (sem limite no futuro) e `mergeRemote`
  (`src/lib/agenda/personalEvents.ts`) troca os do usuário logado pelos do banco, de forma pura e idempotente; ficam os de
  outros usuários, os pendentes e os antigos ainda não enviados. Criar com sessão
  guarda no aparelho como `pending` (id uuid) e envia na hora; falha não perde nada (fica local e pendente, aviso discreto,
  nova tentativa na próxima sessão). Os compromissos antigos do aparelho (`pe_…`) sobem **uma única vez** com um uuid
  determinístico (`migratedEventId`: reenviar é inofensivo e a mesclagem não duplica). Apagar tira do aparelho na hora e do
  banco em seguida. Sem sessão tudo segue só local. V-04 não muda: compromisso só gera **aviso** ao próprio usuário
  (`isAvailable` com `includePersonal`) sobre escalas de todos os grupos dele (P-04) e a sobreposição real entre plantões de
  grupos diferentes continua bloqueando (P-05), agora com os dados mesclados (`mergeEvents.test.ts`). "Começar do zero" não
  apaga o que já está na conta. Testes: `personal_events_rls.test.sql` (pgTAP) e Vitest.
- **A-14** Trocas reais (Fase 5, `supabase/migrations/20261206000000_swaps.sql`): **materialização mínima**. Os plantões
  continuam gerados pelos aparelhos a partir das regras (A-11); só o plantão que mudou de mãos ganha uma linha em
  `shift_overrides` (id = o id determinístico `sh_<regra>_<yyyyMMddHH>`, dono atual, horário, turno, status
  `scheduled`/`swapped`; o dono original fica numa coluna que o app não lê). A cadeia (P-06) é `shift_transfers`
  (T-06, RLS própria) e os pedidos são `swap_requests` (`swap`, `undo`, `return`; visíveis ao solicitante, ao alvo e aos
  gerentes do grupo). Escrita só pelas RPCs `security definer` (`search_path ''`, sem `execute` para `anon`):
  `request_swap`, `request_undo`, `request_return`, `accept_swap`, `reject_swap`, `cancel_swap` e `expire_swap_requests`.
  **Existência do plantão:** o servidor só aceita um id que uma regra gera, porte fiel de `generateShifts`
  (`pattern_starts`/`generated_shift`: ciclo a partir da âncora, paridade do dia do mês e dias da semana no fuso do
  grupo; regra ativa, ou inativa só para plantões que começam antes de `ended_at`), ou que já tenha override (P-02).
  Como o id leva só a hora (`yyyyMMddHH`), o servidor o lê no fuso do grupo; um aparelho em outro fuso gera ids
  diferentes e seus pedidos são recusados ("Plantão não encontrado"). Sobreposição (P-05): `user_shifts_between` gera as
  ocorrências das regras da pessoa em todos os grupos numa janela curta e junta os overrides. O app (`mergeRemote`,
  `mergeTransfers.ts`) traz overrides, a cadeia permitida e os pedidos no snapshot; override vence o gerado; quem está
  fora da cadeia recebe o plantão sem histórico. Ações do store (`requestSwap`, `requestUndo`, `requestReturn`,
  `acceptSwap`, `rejectSwap`, `cancelSwap`) viram assíncronas e vão ao banco quando o plantão/pedido é de grupo real
  (`remoteSwapActions.ts`); sem grupo real o código cai no mock local; não há "Simular aceite/recusa". V-04 não muda
  (compromisso só avisa). O aviso ao alvo e ao solicitante nasce no servidor (A-17). Testes: `swaps_rls.test.sql` (pgTAP), `mergeTransfers.test.ts`,
  `remoteSwapActions.test.ts`, `swapsApi.test.ts`.
- **A-15** Faltas, atestados e folgas reais (Fase 6, `supabase/migrations/20261207000000_absences_leaves.sql`):
  reaproveita `shift_overrides` (A-14; a linha nasce em `lock_shift_overrides` quando falta) e acrescenta os status
  `absent` e `day_off` ao check. **Desvio do plano:** não existe status `medical_leave` no banco, porque
  `shift_overrides` é legível por todo o grupo (V-06); o tipo vive em `shift_absences` (`shift_id` único, `group_id`,
  `user_id`, `type` `absence`|`medical_leave`, `note` ≤ 500, `created_by`) e o app converte `absent` + registro de
  atestado em `medical_leave` só para quem recebe o registro. `leave_requests` (`shift_ids`, `reason`, `note`,
  `status` `pending`|`approved`|`rejected`|`cancelled`, `manager_note`, `decided_by/at`). Ambas com RLS de leitura só da
  pessoa e dos gerentes do grupo; nenhuma escrita direta. RPCs `security definer` (`search_path ''`, sem `execute` para
  `anon`): `set_shift_absence` (registra ou corrige; falta só após o início; remove pedidos de troca pendentes do plantão),
  `clear_shift_absence` (volta a `scheduled`/`swapped`), `request_leave`, `cancel_leave`, `decide_leave` (E-01).
  `user_shifts_between` passou a contar plantão `absent` na sobreposição. O snapshot traz `shift_absences` (dos plantões que
  terminam desde o mês anterior) e `leave_requests` (pendentes e recentes); `mergeAbsences.ts` os converte e
  `applyAbsenceTypes` aplica o tipo; `mergeRemote` descarta faltas/folgas locais de grupo real (T-08). Ações do store
  (`markAbsence`, `clearAbsence`, `requestLeave`, `cancelLeave`, `decideLeave`) viram assíncronas e vão ao banco quando o
  plantão/pedido é de grupo real (`remoteAbsenceActions.ts`); sem grupo real cai no mock local. Na tela, o gerente
  marca/corrige/remove falta e atestado de qualquer membro pelo detalhe do plantão; colegas comuns veem "Ausente"
  (`isMaskedAbsence`, `lib/schedule/absenceRules.ts`). A cadeia de transferências (`shift_transfers`) não ganha evento
  `leave` em grupo real: o status `day_off` já registra a folga. Testes: `absences_leaves_rls.test.sql` (pgTAP),
  `mergeTransfers.test.ts`, `remoteAbsenceActions.test.ts`, `absencesApi.test.ts`, `absenceRules.test.ts`.

- **A-16** Extras reais (Fase 7, `supabase/migrations/20261208000000_extras.sql`): ao contrário dos plantões de regra
  (A-14), o extra **é gravado**. `extra_shifts` (`group_id`, `date`, `period`, `starts_at`/`ends_at` calculados no
  servidor, `slots` 1–10, `note`, `status` `open`|`filled`|`cancelled`, `created_by`), `extra_assignments` (um convite
  por pessoa: `pending`|`accepted`|`declined`, `responded_at`) e `extra_offers` (`slots` jsonb de `{date, period}`,
  `status` `pending`|`approved`|`partially_approved`|`rejected`|`cancelled`, `approved_slots`, `manager_note`,
  `decided_by/at`). **Desvios do plano:** não há `invited_user_ids` nulo ("todos os livres"): os convidados são sempre
  linhas de `extra_assignments`, porque o RLS precisa esconder a lista de convidados dos colegas (V-07), e "todos os
  livres" é resolvido no cliente (E-04); o convite tem também `pending`. RPCs `security definer` (`search_path ''`, sem
  `execute` para `anon`): `create_extra`, `respond_extra`, `cancel_extra`, `create_extra_offer`, `cancel_extra_offer`,
  `decide_extra_offer`; helpers internos `extra_slot_range` (porte de `shiftRange`), `extra_parse_slots`,
  `extra_lock_user` (trava de aviso por pessoa: duas aprovações/aceites simultâneos não furam P-05) e
  `extra_refresh_status`. `user_shifts_between` foi redefinida (migration nova) para contar extras aceitos e não
  cancelados (id `rx_<extra>_<pessoa>`). O snapshot traz `extra_shifts` com os convites visíveis embutidos e
  `extra_offers`; `mergeExtras.ts` converte (extra aceito vira `Shift` `kind: 'extra'` com id `rx_…` e cadeia `extra`) e
  `mergeRemote` descarta extras/ofertas locais de grupo real (T-08). Extra cancelado some do snapshot. Ações do store
  (`createExtra`, `respondExtra`, `cancelExtra`, `offerExtra`, `cancelExtraOffer`, `decideExtraOffer`) viram
  assíncronas e vão ao banco quando o grupo é real (`remoteExtraActions.ts`). **Lotação, escala do grupo, calendário
  pessoal e relatório (G-01, G-03)** continuam sendo funções puras do cliente sobre o estado mesclado, que agora inclui
  os extras aceitos: o relatório conta extras por pessoa; CSV inalterado. Extra de grupo real fica fora de troca,
  folga, falta e atestado (`isRemoteExtraShiftId`). Testes: `extras_rls.test.sql` (pgTAP), `mergeExtras.test.ts`,
  `remoteExtraActions.test.ts`.

- **A-17** Notificações reais (Fase 8, `supabase/migrations/20261209000000_notifications.sql` e
  `20261209010000_notification_events.sql`). **Tabelas** (RLS, sem escrita direta pelo app): `notifications` (`user_id`,
  `group_id`, `type`, `title`, `body`, `link` interno, `send_at`, `sent_at` do push, `read_at`, `urgent`, `event_at`,
  `dedupe_key` único por pessoa); o app lê **só as suas já vencidas** (policy `send_at <= now()`), sem `sent_at`,
  `event_at` nem `dedupe_key`. `notification_prefs` (por pessoa; sem linha vale o padrão do app) e `push_subscriptions`
  (por endpoint; só o dono lê e nunca `p256dh`/`auth`). RPCs `security definer` (`search_path ''`, sem `execute` para
  `anon`): `mark_notification_read`, `mark_all_notifications_read`, `set_notification_prefs` (parcial, valida em pt-BR),
  `save_push_subscription` (o mesmo navegador usado por outra conta passa a ser dela; até 10 aparelhos) e
  `delete_push_subscription`. **Decisão: triggers, não RPCs recriadas.** Cada evento (N-06) é um trigger `after
insert/update` na tabela do evento, que chama `notify_user`/`notify_managers`: nenhuma RPC já aplicada foi reescrita,
  não há caminho de escrita que esqueça o aviso, e `auth.uid()` identifica quem agiu (para não avisá-lo). Os triggers
  olham a transição de status (`pending` → decidido; extra → `filled`/`cancelled`), então cancelar um pedido ou aprovar
  uma oferta de extra (que já cria o extra aceito) não gera aviso duplicado. **`send_at`**: `notify_user` calcula com
  `notif_event_send_at(now(), …)` (porte de `computeEventSendAt`), com as preferências da pessoa, o fuso do perfil e os
  fins dos plantões noturnos dela (`notif_user_shifts`: regras, plantões trocados e extras aceitos); é urgente se o
  evento começa em menos de 12h. **Lembretes**: `generate_shift_reminders(horizonte = 3 dias)` (só o dono do banco
  executa, pelo cron) usa `notif_reminder_at` (porte de `computeShiftReminder`), chave `reminder:<id do plantão>` por
  pessoa (`on conflict … do update` só se ainda não despachado e no futuro; apaga os obsoletos que ainda não saíram).
  **Despacho**: `claim_due_notifications` (só `service_role`) reivindica as vencidas com `for update skip locked` e marca
  `sent_at` antes do envio (no máximo uma vez; falha de envio perde só o push, o aviso fica no app); devolve uma linha
  por inscrição. A Edge Function `supabase/functions/dispatch-notifications` (Deno + `npm:web-push`) valida o cabeçalho
  `x-cron-secret`, envia, apaga inscrição que responde 404/410 e devolve o resumo. **Agendamento**:
  `supabase/cron/notifications.cron.sql` (pg_cron + pg_net + Vault), que o usuário roda à mão em produção (README). **No
  app**: `fetchSnapshot` traz `notifications` e `notification_prefs`, `mergeRemote` os aplica (`mergeNotifications.ts`;
  as notificações locais ficam); `markNotificationRead`, `markAllNotificationsRead` e
  `updatePrefs` aplicam no estado na hora e enviam ao banco (`mock/remoteNotifications.ts`); sem linha de preferências
  no banco, as locais sobem **uma única vez** (migração). Push no navegador: `public/sw.js`, `lib/notifications/push.ts`
  (puro), `pushClient.ts` e o cartão `PushCard` em Preferências. **Desvios do plano:** o cron guarda a URL e o segredo
  no Vault (não no comando agendado); `profiles.quiet_*` (Fase 1) deixou de ser usado pelas notificações (o silêncio
  vive em `notification_prefs`). Testes: `notifications_send_at.test.sql` e `notifications_events.test.sql` (pgTAP),
  `mergeNotifications.test.ts`, `remoteNotifications.test.ts`, `push.test.ts`, `merge.test.ts`.

- **A-18** Google Agenda **só leitura** (Fase 9 e 9b; `supabase/migrations/20261210000000_google_calendar.sql`, depois
  `20261213000000_google_import_only.sql`; Edge Function `google-sync`, `supabase/cron/google-sync.cron.sql`; V-05).
  **Consentimento:** conta que já tem Google repete o `signInWithOAuth`; conta sem Google (e-mail e senha, A-27) usa
  `linkIdentity`, com os mesmos escopos e parâmetros e sem `login_hint` (exige "manual linking" ligado), porque
  `signInWithOAuth` com um Google de outro e-mail criaria ou entraria em outra conta. Volta com erro (Google já ligado
  a outra conta, consentimento negado, sem `code`) vai às Preferências com a mensagem, não ao login. No caso comum:
  `signInWithOAuth` do Supabase de novo, com `scopes` (só `calendar.events.readonly`),
  `access_type=offline`, `prompt=consent`, `include_granted_scopes=true` e `login_hint` (o e-mail da identidade
  Google); escolhido porque `linkIdentity` não liga a mesma conta Google duas vezes e um OAuth próprio exigiria o segredo do cliente no servidor
  do Next e outro redirect. A volta (`/auth/callback?connect=google_calendar`, servidor) confere que a sessão é do mesmo
  usuário (outra conta Google → sessão encerrada, nada guardado) e grava o `provider_refresh_token` pela RPC
  `save_google_connection`, que o põe no **Supabase Vault**. **Tabelas:** `google_integrations` (RLS só do dono; o app lê
  só `user_id, status, granted_scopes, last_sync_at, last_error, updated_at`, sem grant em `vault_secret_id`,
  `next_sync_at` e `sync_lock_until`; sem escrita direta) e `personal_events` com `external_id`/`external_updated_at`
  (único por usuário; `source = 'google'` ⇔ `external_id`; o app só edita/apaga os `manual`, **decisão: importado é só
  leitura**). **RPCs** (`security definer`, `search_path ''`, sem `execute` para `anon`): do app
  `save_google_connection` e `disconnect_google` (caminho garantido: apaga token e importados sem falar com o Google);
  internas (`service_role`) `google_purge(p_user, p_reason)`, `google_get_refresh_token`, `google_claim_due`,
  `google_try_lock`, `google_unlock`. **Fila (decisão):** só o relógio: o cron roda a cada minuto, `google_claim_due`
  reivindica os vencidos (`next_sync_at <= now()`, sem trava) e reagenda +15 min; não há mais triggers que marquem a
  pessoa a cada mudança de escala. **Sincronização** (`_shared/googleSync.ts`, pura e testada com `fetch` simulado):
  importa a agenda principal (mês anterior até +4 meses, A-12) por `external_id`, só remove com a listagem completa.
  `invalid_grant` → `google_purge` com aviso ("desconectada"). Sem a permissão de leitura (`granted_scopes`) o status
  vira `error` com aviso. A Edge Function atende o app (JWT: `sync` e `disconnect`) e o cron (`x-cron-secret`) e é
  deployada com `--no-verify-jwt`; client ID/secret só nos segredos dela (o mesmo cliente OAuth do login). Cliente:
  `lib/google/` (escopo, estados, textos), cartão `views/notifications/GoogleCalendarCard` e diálogo simples de
  desconexão. O onboarding só informa (liga-se depois, em Preferências, porque o consentimento é um redirecionamento).
  **`import_enabled` e `export_enabled` saíram** (migration `…213`): conectado = importando; quem tinha a importação
  desligada foi desconectado na migration. **Limites conhecidos:** convites recusados no Google ainda são importados
  (não lemos convidados, V-05); agendas "Plantões" criadas antes da 9b ficam no Google da pessoa (sem o escopo antigo o
  app não consegue apagá-las: a pessoa apaga por lá). **Trava e nova tentativa:** cada rodada pega `google_try_lock`
  (coluna `sync_lock_until`, expira em 3 min; também empurra o cron 15 min) e solta com `google_unlock`, então o app e
  o cron nunca sincronizam a mesma pessoa juntos (`busy` → "Já estamos sincronizando"). As chamadas ao Google repetem
  até 3 vezes com espera de 1 s, 2 s e 4 s em limite de taxa (403 `rateLimitExceeded`/`userRateLimitExceeded`, 429) e
  5xx (`_shared/googleRetry.ts`). Erros vão ao log da função só como status e motivo do Google. Testes:
  `google_calendar.test.sql`, `google_sync_lock.test.sql`, `google_cron_toggle.test.sql` (pgTAP) e
  `src/lib/google/*.test.ts` (Vitest).
- **A-19** Agendamentos econômicos (`supabase/migrations/20261211000000_google_cron_toggle.sql`, `supabase/cron/*.sql`).
  **Decisão (pedido do usuário):** o job `google-sync` só fica **ativo** enquanto houver ao menos uma agenda conectada:
  a trigger de `google_integrations` (insert, delete ou mudança de `status`) chama `google_sync_cron_refresh()`, que
  ativa o job ao conectar e, ao desconectar ou dar erro, confere se ainda há alguém conectado (se há, mantém; se não,
  desativa) via `cron.alter_job`. Sem pg_cron ou sem o job (ex.: local) não faz nada. Além disso, os jobs que chamam
  Edge Function só fazem a chamada HTTP se houver trabalho: `google-sync` se houver integração vencida
  (`next_sync_at <= now()`), `dispatch-notifications` se houver notificação vencida e não enviada. Ociosos, custam
  uma consulta no banco por minuto e nenhuma invocação de função. Os crons rodam no Supabase (pg_cron), não na Vercel.

---

- **A-20** Testes e2e (H-01): Playwright (`npm run test:e2e`, pasta `e2e/`, Chromium 375×812), **fora** do `npm run check`/pre-push/CI
  porque precisa de Docker. Só local: `next build` + `next start` em porta própria (3200) contra o Supabase local, nunca
  produção (URL fora de 127.0.0.1/localhost aborta). Sessão de teste: usuários criados no banco local no setup (admin API
  com a service role local, só no código de teste) e cookies do `@supabase/ssr` injetados no `storageState`; o app não
  tem login só de teste. O login com e-mail (A-27) é testado pela tela, lendo o código no Mailpit local. Fluxos: grupo e escala + entrada por código, troca, extra, sem rolagem horizontal, offline.
- **A-21** **Só dado real** (decisão do usuário em 2026-12-07: "agora só vai ter dado real em produção"): o app não
  oferece dados fictícios nem grupos de exemplo, em nenhum ambiente. O estado inicial é `createEmptyState`
  (`mock/emptyState.ts`: só a pessoa logada, sem nome; o nome e a foto vêm do perfil via `group_people()` em
  `mergeUsers` e `withProfile`); saíram "Começar do zero"/"Carregar dados de exemplo" (`resetMock`, `loadExample`), o
  seletor "Ver como" (`setViewAs`, `isLocalDev`, `lib/env.ts`), o rodapé "Mock · dados fictícios", a busca de convite em
  grupos locais, os botões "Simular aceite/recusa/aprovação" e o anexo simulado de atestado. `STORAGE_KEY` foi a
  `escala-mock-v12` (descarta o que foi salvo antes). O `seed.ts` (e `src/test/cleanStart.ts`) ficou **só como fixture
  dos testes Vitest** e não é importado por código de produção; os `remote*Actions` ainda têm o caminho "sem grupo
  real" (mock local) por serem a mesma lógica pura testada, mas nenhum grupo local existe para acioná-lo. A landing
  (`views/landing/*`) mantém prévias estáticas de marketing, que são ilustração da página pública.
- **A-22** Escala pessoal (P-09, V-08; `supabase/migrations/20261214000000_personal_schedule.sql`; plano e decisões do
  usuário em `docs/briefs/escala-individual.md`). **Modelo:** cada escala pessoal é um grupo de uma pessoa só
  (`groups.kind = 'personal'`, `invite_code` nulo, a pessoa é a única `manager` com `on_duty`), então regras
  (`schedule_patterns`), ids `sh_<regra>_<yyyyMMddHH>`, `user_shifts_between`/`has_shift_overlap` (P-05), lembretes (A-17),
  `shift_absences` e o RLS valem **sem redefinir nenhuma função de geração**. `personal_contacts` (nome ≤ 60, `color` e
  `icon` de conjuntos fechados) e `personal_swaps` (`shift_id` único, `contact_id`, `received_extra_id`, `note`) têm RLS
  só do dono. `shift_overrides.status` ganhou `given_away`. **Triggers de guarda:** `guard_team_group` (before insert em
  `swap_requests`, `extra_shifts`, `extra_assignments`, `extra_offers`, `leave_requests`, `group_join_requests`: recusa
  grupo pessoal; os extras só entram dentro das RPCs de troca pessoal, via `app.personal_rpc`) e `guard_personal_members`
  (só o dono, `manager`, `on_duty`). **RPCs** `security definer` (`search_path ''`, sem `execute` para `anon`):
  `create_personal_schedule(p_name, p_color, p_pattern)` (nome ≤ 80, até 20 por pessoa), `set_personal_schedule`,
  `end_personal_schedule`, `delete_personal_schedule`, `set_personal_day_off(p_shift, p_on)`,
  `register_personal_swap(p_shift, p_contact, p_note, p_received)` e `undo_personal_swap`; falta e atestado usam as RPCs
  já existentes. Helpers internos: `is_personal_group`, `personal_group_of` (mesmo erro para "não existe", "não é
  pessoal" e "é de outra pessoa"), `personal_shift_lock` (`personal_check_overlap` saiu, A-26). **Cliente:** `lib/personal/` (tipos, contatos, trocas), `groups/personalApi.ts`, `groups/mergePersonal.ts`,
  `mock/remotePersonalActions.ts`, `schedule/personalOverlap.ts` (aviso ao ser aprovado num grupo), `components/personal/`
  (contatos, troca, aviso de sobreposição) e `views/calendar/PersonalShiftActions.tsx`. Testes:
  `supabase/tests/database/personal_schedule.test.sql` (pgTAP) e Vitest (`lib/personal`, `mergePersonal`).

- **A-23** Ações rápidas da escala pessoal (P-09; `supabase/migrations/20261215000000_personal_quick_actions.sql`, pgTAP
  `personal_quick_actions.test.sql`). RPCs `security definer` (`search_path ''`, sem `execute` para `anon`):
  `set_personal_days_off(p_shifts text[], p_on)` (férias: chama `set_personal_day_off` em cada plantão, numa transação;
  até 200; qualquer erro desfaz o lote), `add_personal_extra(p_group, p_slot)` (`p_slot` = `{date, period, startTime?,
hours?}`; sem horário usa `extra_slot_range`; dia de 60 dias atrás a um ano à frente; `has_shift_overlap` bloqueia;
  grava `extra_shifts` + `extra_assignments` aceito com a GUC `app.personal_rpc`, como a troca pessoal) e
  `remove_personal_extra(p_extra)` (só o dono; recusa o extra que veio de `personal_swaps`). **Cliente:**
  `lib/personal/vacation.ts` (`vacationPlan`), `extraIdOfShiftId` (`groups/mergeExtras.ts`), ações
  `setPersonalDaysOff`/`addPersonalExtra`/`removePersonalExtra` (`mock/remotePersonalActions.ts`),
  `components/personal/{VacationDialog,PersonalExtraDialog,TeamOnlyGate}` e `views/calendar/PersonalDayActions`.
- **A-24** Troca pessoal com contrapartida (P-09; `supabase/migrations/20261216000000_personal_swap_counterpart.sql`,
  pgTAP em `personal_schedule.test.sql`). `register_personal_swap` passa a exigir `p_received`
  (`{date, period, startTime?, hours?}`, formato do extra pessoal; sem `startTime` vale o turno da escala), no mesmo mês
  civil (fuso do grupo) do plantão passado adiante; erros em pt-BR. **Cliente:** `lib/personal/{swaps,slot}.ts`
  (`swapCandidates`, `isSameSwapMonth`, `canRegisterSwapOnDay`, `SlotDraft`) e
  `components/personal/{PersonalSlotFields,SwapShiftPicker,RegisterSwapDialog}`.
- **A-25** Convite para instalar (decisão de 2026-12-08). **Por que sumiu:** manifest, ícones e service worker
  estavam válidos (em dev e em produção), mas o app nunca tratava `beforeinstallprompt` e dependia só da oferta automática
  do navegador, que o Chrome mostra uma vez (some por meses depois de dispensada, não existe no iPhone e no desktop é só
  um ícone na barra). Agora `src/lib/pwa/installPrompt.ts` captura o evento já no carregamento (importado pelo
  `ServiceWorkerRegister`, layout raiz), suprime a mini barra do Chrome e a casca do app mostra o convite
  (`AppPrompts` + `common/PromptBanner`): "Instalar" abre o pedido nativo; no iPhone, a instrução "Compartilhar ›
  Adicionar à Tela de Início". Some quando o app está instalado/aberto pela Tela de Início (`appinstalled`,
  `display-mode: standalone`) ou quando a pessoa toca em "Agora não"/"Entendi" ou recusa o pedido nativo (lembrado em
  `localStorage`). Regras puras em `src/lib/pwa/install.ts` (`installOffer`, `pickAppPrompt`, Vitest). O manifest ganhou
  `id: '/calendario'` explícito (o mesmo que o Chrome já calculava pelo `start_url`, então quem instalou não muda).
- **A-26** Sobreposição liberada na escala pessoal (P-09; `supabase/migrations/20270101000000_personal_overlap_allowed.sql`,
  pgTAP em `personal_schedule.test.sql`). `create_personal_schedule` e `set_personal_schedule` deixam de chamar
  `personal_check_overlap`, que foi removida; `has_shift_overlap` não muda. **Cliente:** `computePreview` devolve
  `overlaps` (o que bate) e `blocked` (só escala de grupo) e `OverlapAlert` mostra bloqueio ou aviso. **Assistente limpo:**
  com `cacheComponents` o Next guarda a tela escondida com o estado dela (`<Activity>`), então `/escala/nova` reabria com
  as escolhas da escala anterior; o assistente usa `key` com `bfcacheId` + parâmetros, e salvar navega com `replace`. E2e:
  `07-editar-escala-pessoal`.
- **A-28** Turno de quem começa antes do horário do grupo (P-01; `supabase/migrations/20270102000000_period_early_start.sql`,
  pgTAP em `period_early_start.test.sql`). Caso real de 2027-01-01: escala pessoal das 06h30 às 18h30 aparecia como
  noturna e a das 18h30 às 06h30 como diurna, e o plantão das 06h30 nunca era lembrado (o aviso de noturno cairia às 15h,
  depois do início). `period_at(início, day_start, night_start)` passa a ser a única conta de turno do banco
  (`generated_shift` e `notif_user_shifts`), e a migration acerta o `period` já gravado em `shift_overrides`. Extras
  guardam o turno escolhido na tela e não mudam. **Cliente:** `periodAt`/`periodFor`.
- **A-29** Troca pessoal sem dizer com quem (P-09, L-06; `supabase/migrations/20270102010000_personal_swap_optional_person.sql`,
  pgTAP em `personal_schedule.test.sql`). `register_personal_swap` aceita `p_contact` nulo (= não informado); informado,
  continua tendo de ser um colega da própria pessoa. **Cliente:** `isUnnamedCounterpart` e `swapNote` (`lib/personal/contacts.ts`)
  decidem se há nome para mostrar; `givenAwayLabel` sem nome devolve "Plantão trocado". No código e no banco os nomes
  continuam `contact`/`personal_contacts`.

## Horizonte de melhorias

Ideias aprovadas para fazer depois, sem data. Ao implementar uma, transforme-a em regra acima e tire daqui.

- **H-01 Quality gate de testes** — (e2e Playwright dos fluxos principais em 375px **feito**: `npm run test:e2e`, fora do `check`, ver README › Testes e2e e A-20.) hoje o gate só mede cobertura de `src/lib` e passa com testes que dependem da
  máquina (caso real: testes de silêncio quebraram no CI em UTC). A melhorar:
  - CI roda a suíte em mais de um fuso (ex.: `TZ=UTC` e `TZ=Asia/Tokyo`, além do padrão) para pegar dependência
    escondida de fuso;
  - regra de lint/helper que impeça montar horários de teste com `new Date(y, m, d, h)` sem passar pelo fuso do
    projeto (`zonedTime`);
  - testes de componentes (jsdom + Testing Library) para fluxos críticos: aceitar extra/troca com emenda, pedidos;
  - testes rodando em ordem aleatória (`sequence.shuffle`) para pegar dependência entre testes.

- **A-27** **Login com e-mail e senha** (decisão do usuário em 2027-01-01): entra-se com o Google **ou** com e-mail e
  senha. **Celular fica para depois** (SMS é cobrado por mensagem); nada de celular aparece na tela.
  - **Código em vez de link:** os e-mails (`supabase/templates/`) trazem um código de 6 números (`{{ .Token }}`)
    digitado no app. O app é PWA instalado: um link abriria em outro navegador e a sessão se perderia. Nova senha:
    código, depois `updateUser`; aceito o código, uma falha na senha repete só a senha. "Reenviar código" espera 60 s.
  - **Visual dos e-mails** (pedido do usuário em 2027-01-01): em pt-BR, com a logo, as cores da marca (M-05) e o código
    em destaque; sem link nem botão. Layout em tabela com estilo embutido, porque leitores de e-mail ignoram CSS
    moderno. A logo é o `icon-192.png` do site publicado.
  - **Confirmação de e-mail sempre ligada:** o Supabase junta contas pelo e-mail verificado; sem confirmação, alguém
    cadastraria o e-mail de outra pessoa e teria acesso quando ela entrasse com o Google.
  - **Senha regravada após o código do cadastro:** repetir o cadastro de um e-mail não confirmado não troca a senha no
    Supabase, então valeria a de quem cadastrou primeiro. Por isso, confirmado o código, o app grava a senha digitada
    por quem confirmou (`same_password` é sucesso); se falhar, mostra o erro e repete só essa etapa.
  - **Não revelar se um e-mail tem conta:** cadastro e "Esqueci a senha" respondem igual nos dois casos, com textos
    neutros. O Supabase só responde assim com "Confirm email" **e** "Confirm phone" ligados (este vale mesmo sem login
    por celular); o app trata `user_already_exists` como envio feito. Conta criada pelo Google ganha senha em "Esqueci
    a senha".
  - Senha de 8 caracteres ou mais. Senha e código nunca vão para log, URL ou armazenamento. Validação e mensagens em
    `lib/auth/emailAuth.ts`.
- **A-30** **Foto de perfil enviada pela pessoa** (pedido do usuário em 2027-01-01: quem entra com e-mail não recebe a
  foto do Google; `supabase/migrations/20270103000000_avatar_photos.sql`). Opcional e para todos, no passo 1 do
  onboarding e no cartão do perfil em Mais (`common/AvatarPicker`).
  - **Tela:** tocar na foto ou em "Colocar foto" / "Trocar foto" abre direto o seletor de arquivos (galeria ou câmera).
    A prévia já cortada ("Sua foto", "Seus colegas de grupo veem esta foto.") só grava em **"Usar esta foto"**. Sem
    recorte manual, zoom nem galeria de desenhos.
  - **No aparelho:** quadrado central, 320×320, JPEG 0,85 com fundo branco, na orientação da câmera; os metadados
    (localização) não são enviados.
  - **Onde fica:** bucket público `avatars` (só JPEG, até 200 KB), um arquivo por pessoa em `<uid>/avatar.jpg` (as
    policies só aceitam esse nome); `profiles.avatar_url` guarda a URL pública com `?v=` para furar o cache. Quem tiver
    o link abre a imagem.
  - **"Remover foto"** só aparece para foto enviada: apaga o arquivo e volta para a foto do Google, se houver, senão
    para o desenho.
  - Apagar o usuário **não** apaga o arquivo: excluir conta inclui apagar a pasta no Storage (README). A Política
    descreve a foto (V-03).

---

## Decisões substituídas

| Antes                                                                                                                                                   | Agora                                                                                                                                                                                                                   | Ref.      |
| ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| Férias pessoais só viravam folga nos plantões do período (o período não era guardado; o calendário mostrava só a marca de folga nos dias de plantão)    | O período é gravado (`personal_vacations`) e todos os dias dele têm fundo próprio no Meu calendário, com ou sem plantão (P-09, C-11; pedido do usuário em 2026-12-08)                                                   | —         |
| Turno pela hora exata do grupo: 06h30 num grupo 07h/19h era noturno (P-01)                                                                              | Até 2h antes do turno já conta como ele (P-01, A-28; pedido do usuário em 2027-01-01)                                                                                                                                   | —         |
| Troca pessoal com "Registrar troca", "Qual plantão você trocou?" e "Dia da troca", horário sempre no padrão da escala (L-06, P-09)                      | "Trocar plantão" no dia de plantão e "Trazer um plantão para este dia" no dia livre, com a pergunta de quando vai pagar, horário igual ao do plantão e resumo por extenso (L-06, P-09; pedido do usuário em 2027-01-01) | —         |
| Resumo da troca em duas frases, sem o lugar ("Ana faz o seu plantão de sáb, 09/01…"), e colega e anotação sempre abertos (L-06)                         | "Vai ficar assim", com os dias, os lugares e as cores; colega e anotação recolhidos (L-06, L-08; pedido do usuário em 2027-01-01)                                                                                       | —         |
| "Personalizado" aceitava qualquer soma de horas, até folga vazia (P-03)                                                                                 | "Outra escala": folga obrigatória e ciclo de pelo menos 24 h (P-03, L-08; pedido do usuário em 2027-01-01)                                                                                                              | —         |
| "Encerrar" e "Excluir" como dois botões no cartão da escala pessoal (P-09)                                                                              | "Remover escala", que explica as duas opções (P-09; pedido do usuário em 2027-01-01)                                                                                                                                    | —         |
| Painel do dia com todas as ações do plantão e do dia como botões (P-09)                                                                                 | Ação principal + "Mais" e "Adicionar" (C-14; pedido do usuário em 2027-01-01)                                                                                                                                           | —         |
| Troca pessoal exigia um "contato pessoal" cadastrado (P-09)                                                                                             | Com quem trocou é opcional e se chama "colega"; sem nome, "Plantão trocado" (L-06, P-09, A-29; pedido do usuário em 2027-01-01)                                                                                         | —         |
| Troca pessoal com plantão recebido opcional ("Só passei o meu"), só diurno/noturno, em qualquer mês                                                     | Recebido obrigatório, no mesmo mês, com início e duração ajustáveis; também a partir de um dia vazio e da lista (P-09, A-24)                                                                                            | —         |
| Nome "Escala", ícone de calendário genérico                                                                                                             | "Meu Plantão" com logo dia/noite (M-01, M-02)                                                                                                                                                                           | `da0ce6d` |
| "Aceitar gera uma dobra de 24h (07h → 07h)"                                                                                                             | Frase explicando a emenda com dia e hora (L-02, L-03)                                                                                                                                                                   | `6e3026d` |
| Gerente via "em dobra" / "disponível para dobra"                                                                                                        | "24h seguidas" / "pode emendar com outro plantão" (D-04, L-02)                                                                                                                                                          | —         |
| Conceito de "turma" no cadastro de escala                                                                                                               | "Hoje ou amanhã" no 12x36 / "próximo plantão" (P-03)                                                                                                                                                                    | `da949b7` |
| Selo de dobra sobreposto na célula                                                                                                                      | Chip compacto "24h" (D-03)                                                                                                                                                                                              | `714f290` |
| Hoje como círculo no número                                                                                                                             | Célula inteira contornada (C-02)                                                                                                                                                                                        | `1f44df1` |
| Checkbox/radio nativos                                                                                                                                  | `SelectableRow` (C-05)                                                                                                                                                                                                  | `19ca471` |
| Evento pessoal bloqueava troca/extra; outros viam "indisponível"                                                                                        | Só aviso ao próprio usuário; invisível aos outros (V-01, V-04)                                                                                                                                                          | —         |
| Google Agenda só exportava plantões (+ freebusy opcional)                                                                                               | Só leitura: traz eventos do usuário; nada é escrito no Google (V-05)                                                                                                                                                    | —         |
| Usuário logado herdava os grupos e plantões do usuário de exemplo `u1`                                                                                  | Começa limpo; sem exemplo nenhum (A-09, A-21)                                                                                                                                                                           | —         |
| "Dobra" permitido como termo de código/comentário                                                                                                       | Termo banido do projeto inteiro (L-02)                                                                                                                                                                                  | —         |
| "Ver como: Membro/Gerente" visível para todos (G-02)                                                                                                    | Removido; a visão segue o papel (G-02, A-21)                                                                                                                                                                            | —         |
| Convite achava grupos de exemplo do mock em qualquer ambiente (G-08)                                                                                    | Código procurado só no Supabase (G-08, A-21)                                                                                                                                                                            | —         |
| Grupo real (Fase 2): mudança de escala aplicava direto e só local (G-05)                                                                                | Pedido com aprovação do gerente no banco; gerente aplica direto (A-11)                                                                                                                                                  | —         |
| Grupo real: cada pessoa só via os próprios plantões (A-10, provisório)                                                                                  | Regras no banco; todos do grupo veem os plantões de todos (A-11)                                                                                                                                                        | —         |
| Aprovar entrada gerava a escala local no aparelho (`jr-<id>`)                                                                                           | `decide_join_request` cria a regra no banco (A-11)                                                                                                                                                                      | —         |
| Compromissos pessoais só no `localStorage` do aparelho (A-04, A-09)                                                                                     | Guardados na conta (`personal_events`), só o dono vê (A-13)                                                                                                                                                             | —         |
| "Hoje" fixo do mock (2026-12-01 09:00) e janela de geração fixa (`SEED_FROM`/`SEED_TO`)                                                                 | Relógio real e janela relativa a hoje (A-12)                                                                                                                                                                            | —         |
| Trocas, desfazer e pedir de volta só locais (o colega nunca via o pedido)                                                                               | Pedidos, plantões trocados e cadeia no banco; aceite transacional (A-14)                                                                                                                                                | —         |
| Mensagem opcional na troca comum (T-04) e antecedência só em desfazer/devolver (T-05)                                                                   | Mensagem obrigatória e antecedência em todo pedido de grupo real (T-04, T-05)                                                                                                                                           | —         |
| Mesclagem preservava plantões com troca local de grupo real (A-11)                                                                                      | Trocas locais de grupo real descartadas; o banco decide (T-08, A-14)                                                                                                                                                    | —         |
| Faltas, atestados e folgas de grupo real só no aparelho (T-08, A-11)                                                                                    | No banco; locais de grupo real descartados; tipo só para a pessoa e gerentes                                                                                                                                            | —         |
| Colegas viam "falta" ou "atestado" do plantão de outro (mock)                                                                                           | Colegas comuns veem só "Ausente" (V-06)                                                                                                                                                                                 | —         |
| Anexo de atestado simulado em qualquer grupo                                                                                                            | Sem anexo (V-06, A-21)                                                                                                                                                                                                  | —         |
| Extras e ofertas de extra só locais; convite simulado pelo gerente                                                                                      | No banco, com aceite transacional; cada pessoa responde por si (E-04, A-16)                                                                                                                                             | —         |
| Extras locais de grupo real preservados na mesclagem (A-11)                                                                                             | Descartados; o banco manda (T-08, A-16)                                                                                                                                                                                 | —         |
| Notificações criadas no estado local de quem agiu (o colega nunca recebia)                                                                              | Criadas no servidor, na transação do evento, para a pessoa certa (N-06, A-17)                                                                                                                                           | —         |
| Preferências de aviso e silêncio só no aparelho (e `profiles.quiet_*`)                                                                                  | `notification_prefs` no banco; as locais sobem uma vez (A-17)                                                                                                                                                           | —         |
| Lembrete de plantão calculado só no cliente                                                                                                             | Gerado pelo servidor de hora em hora, idempotente, com push (N-06, A-17)                                                                                                                                                | —         |
| Falta/atestado: aviso ao gerente mostrava o tipo (mock)                                                                                                 | Aviso nunca diz o tipo: "Ausência registrada" (N-07, V-06)                                                                                                                                                              | —         |
| Switches locais "Sincronizar" e "Importar horários ocupados" (mock, sem efeito)                                                                         | Integração real por consentimento incremental (V-05, A-18)                                                                                                                                                              | —         |
| Política descrevia a integração como planejada e citava o "local" do evento                                                                             | Escopos exatos; só título, horário e dia inteiro lidos (V-03, A-18)                                                                                                                                                     | —         |
| Onboarding ligava o Google Agenda com um switch                                                                                                         | Só informa; liga em Preferências (redirecionamento de consentimento, A-18)                                                                                                                                              | —         |
| O app editava e apagava qualquer compromisso próprio (A-13)                                                                                             | Só os `manual`; importado do Google é só leitura (A-13, A-18)                                                                                                                                                           | —         |
| Google Agenda de mão dupla: exportava plantões (`calendar.app.created`), com opções, vínculos e triggers de "sujo"                                      | Só importação (`calendar.events.readonly`). Motivo: plantões só no app, fonte única; exportar criava uma segunda agenda para manter atualizada sem necessidade; avisos já vêm do app (V-05, A-18)                       | 9b        |
| Cores do app (botões, `--brand`, `theme_color`) em azul/índigo (M-05 antiga)                                                                            | Marinho `#24306e` e âmbar `#ffb347` da logo por tokens (M-05, H-02)                                                                                                                                                     | —         |
| Instalação dependia só da oferta automática do navegador; permissão de notificação só em Preferências                                                   | Convite próprio para instalar (pedido nativo ou instrução do iPhone) e para ativar avisos, na casca do app, dispensável e lembrado (A-25, N-08)                                                                         | —         |
| Service worker só de push, sem cache nem offline (A-05 antiga)                                                                                          | Push + offline seguro: só assets estáticos e página offline (A-05, H-03)                                                                                                                                                | —         |
| "Começar do zero" / "Carregar dados de exemplo" em Mais; grupos de exemplo e "Simular aceite/recusa"; rodapé "Mock · dados fictícios"; "Ver como" local | Nada de dado fictício em nenhum ambiente (A-21)                                                                                                                                                                         | —         |
| "Mais › Minha escala" (`/escala`) escondida numa linha de Mais, botão "Nova escala pessoal" e entrar/criar grupo só no `/onboarding` (G-06, G-04)       | Bloco "Minhas escalas" no topo de Mais, `/escala` = "Minhas escalas" e "Adicionar escala" com as três opções (G-06; decisão de 2026-12-08)                                                                              | —         |
| Para ter escala era preciso entrar num grupo (G-04, A-11)                                                                                               | Escalas pessoais sem grupo, várias e com nome (P-09, A-22)                                                                                                                                                              | —         |
| Criar ou mudar escala pessoal era recusado se batesse com outra escala ou grupo (P-09, A-22)                                                            | Salva sempre e só avisa, para a pessoa poder corrigir o horário (P-09, A-26; pedido do usuário em 2027-01-01)                                                                                                           | —         |
| Plantões só do mês anterior até 4 meses à frente; prévia do assistente com dois meses fixos (A-12)                                                      | Qualquer mês, visão do ano inteiro e prévia que anda por todos os meses (A-12, C-12, C-13; pedido do usuário em 2027-01-01)                                                                                             | —         |
| Nome do usuário atual vinha do usuário de exemplo `u1` ("Mateus Lima (você)")                                                                           | Nome e foto do perfil real em todo lugar (A-21)                                                                                                                                                                         | —         |
| Login só com Google (A-07, A-08, M-07)                                                                                                                  | Google ou e-mail e senha, com código por e-mail; celular adiado por custo (A-27; decisão de 2027-01-01)                                                                                                                 | —         |
