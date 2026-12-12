# Pendências antes do comercial

Itens combinados durante o desenvolvimento que ficaram propositalmente
adiados — não são bugs em aberto, são decisões de quando agir. Cada um tem
o gatilho de quando revisitar.

## Infra / backup

- **Upgrade do plano Neon (snapshots agendados)**: hoje a janela de restauração
  automática é de só 6 horas, e não há snapshot recorrente configurado (só
  manual, sob demanda). Decisão do usuário: manter manual (criar snapshot à
  mão antes de mudanças de schema) até as primeiras vendas, e pagar o
  upgrade com a receita inicial. **Gatilho: primeira venda confirmada.**
- **Monitoramento de erro em produção** (ex: Sentry): hoje, se algo quebrar
  em produção, só se descobre por relato manual. **Gatilho: antes de abrir
  para clientes externos.**

## Segurança / LGPD (nascem juntas com Multi-Família)

- ✅ **Termo de consentimento com registro de aceite** (2026-09-10) —
  checkbox obrigatório no cadastro ("Li e aceito a Política de
  Privacidade"), registrado em `consent_records` (usuário + versão da
  política + data). `createAccount` recusa o cadastro sem esse aceite.
- ✅ **Política de privacidade — rascunho técnico** (2026-09-10) — página
  pública em `/politica-privacidade`, conteúdo em
  `src/lib/legal/privacy-policy.ts`. Mapeia com precisão o que o Sondar
  faz de verdade (dados coletados, operadores — Vercel, Neon, Anthropic,
  Resend —, retenção, direitos do titular). **Falta**: revisão por
  advogado antes de valer como documento legal definitivo (marcado com
  aviso de rascunho na própria página) e preencher os campos pendentes
  (razão social/CNPJ e contato do responsável).
- ⬜ Exportar meus dados / excluir minha conta (direitos do titular) —
  decisão já tomada: exclusão é soft delete imediato (some do app na
  hora) + expurgo definitivo em até 30 dias. Falta implementar a tela em
  Configurações.
- ⬜ Trilha de auditoria — a tabela `audit_log` já existe no schema desde a
  Etapa 0, mas nunca foi usada. Serve tanto pra LGPD quanto para o futuro
  "desfazer".
- **Gatilho: junto com a implementação de Multi-Família, antes da Etapa 5.**

## Limpeza antes do lançamento comercial

- Remover (ou esconder atrás de flag) a caixa de teste "Avançar parcelas
  pra esse mês" em `/installment-plans` — é só ferramenta de
  desenvolvimento, não deveria existir pra um cliente pagante.
- **Gatilho: quando o avanço automático via cron já estiver validado em
  produção por tempo suficiente sem intervenção manual.**

## Funcionalidades adiadas por decisão explícita (não esquecidas)

- Desfazer / Ctrl+Z — combinar escopo antes de implementar (desfazer só a
  última ação vs. histórico navegável).
- Regras de estabelecimento não alteradas na revisão de fatura deveriam
  salvar sozinhas — falta alinhar o critério exato de "não alterada".
- Calculadora no cabeçalho (cabeçalho fixo durante rolagem já implementado
  em 2026-09-10, em todas as telas).
- Protótipo de chat com IA pra tirar dúvidas sobre a planilha (respostas
  curtas + limite de uso).

## Multi-Família — em andamento (ordem combinada: 1 → 2 → 3, depois LGPD e cobrança)

1. ✅ **Cadastro de conta** (2026-09-10) — signup, confirmação de email,
   esqueci/redefinir senha. Testado end-to-end em produção, inclusive
   recebimento real do email de redefinição de senha via Resend.
   **Falta**: o Resend está em modo sandbox — só entrega email pro
   endereço dono da conta (`evidentestudio@gmail.com`), não pra clientes
   de verdade. Pra enviar pra qualquer destinatário é preciso verificar um
   domínio próprio em resend.com/domains e trocar o `EMAIL_FROM` pra usar
   esse domínio. **Gatilho: antes de abrir cadastro pra usuários reais
   (fora da equipe).**
2. ✅ **Abrir o sistema pra múltiplas famílias** (2026-09-10) — na prática já
   funcionava (login/sessão nunca assumiram household único; todo
   household_id vem da sessão verificada no servidor, nunca do cliente).
3. ✅ **Row-Level Security no Postgres** (2026-09-10) — segunda camada de
   isolamento além do filtro por household_id em cada query: role restrito
   `sondar_app` + política em toda tabela household-scoped (categorias,
   orçamentos, formas de pagamento, parcelamentos, lançamentos, regras,
   notas, ledgers, audit_log, ai_extraction_logs). Mesmo uma query futura
   que esqueça o filtro não consegue ler/gravar dado de outra família — o
   Postgres recusa. Setup em produção concluído: role `sondar_app` criado
   no Neon, `DATABASE_URL_APP` configurada no Vercel (Production/Preview/
   Development), migração `db/006_rls.sql` aplicada e registrada em
   `_sondar_migrations` (junto com 004 e 005, que também estavam
   faltando no registro).
4. 🟡 LGPD — em andamento (ver seção "Segurança / LGPD" acima): consentimento
   e política de privacidade concluídos; exportar/excluir dados e trilha de
   auditoria ainda pendentes.
5. ⬜ Cobrança — depende de decisão de negócio (preço/plano) antes de
   integrar qualquer serviço.

## Roteiro

- `sondar-etapas-implementacao.md` (recebido em 2026-09-11) — roteiro
  mestre, salvo na raiz do repositório. Status de cada etapa frente ao que
  já foi construído:
  - ✅ Etapa 0 (Fundação), 1 (Categorias), 2 (Orçamento/lançamento manual/
    origem), 3 (Extração por IA/regras), 4 (Parcelamento) — concluídas.
  - ✅ Etapa 3.5 (Orçamentos paralelos / ledgers) — não existia neste
    documento original, foi inserida depois entre a 3 e a 4; concluída.
  - 🟡 Multi-Família — inserida antes da Etapa 5 por decisão do usuário
    (também não prevista neste documento original): cadastro/multi-tenant/
    RLS concluídos, LGPD em andamento (ver seção acima).
  - ✅ Etapa 5 (Divisão de lançamento em N categorias) — concluída
    (2026-09). Uma divisão vira N lançamentos reais em `financial_entries`,
    cada um com sua própria categoria/valor, ligados por
    `split_group_id` (`db/011_entry_splits.sql`) — nenhum relatório
    precisou mudar, cada parte já soma certo na categoria dela sozinha.
    `splitEntry` (`src/lib/entries/service.ts`) cobre o lançamento já
    salvo: "+ mais uma parte"/"remover parte" reabrem o grupo e o total a
    preservar é sempre a soma atual do grupo (nunca uma linha isolada);
    colapsar pra 1 parte volta a ser lançamento normal; nunca divide
    receita nem parcela de parcelamento. Dividir na tela de revisão
    (antes de salvar) usa uma chave de correlação do cliente
    (`splitGroupKey`) que o `save-batch` converte no `split_group_id`
    real — `validateSplitGroupTotals`
    (`src/lib/entries/split-validation.ts`, sem dependência de banco,
    usada nas duas telas) trava tudo-ou-nada se a soma não fechar com o
    valor original, exatamente o teste automatizado pedido pelo roteiro.
    **Migração confirmada em produção** (2026-09-15).
  - 🟡 Etapa 6 (Painéis e relatórios) — **painel e radar financeiro**
    concluídos (2026-09), **sugestão por IA fora do radar ainda não**
    (nunca chegou a ser detalhada — não fazia parte do escopo que o
    usuário descreveu pro radar).
    Esclarecimento importante do usuário: "painel compartilhável" é nome
    herdado da época da planilha em Excel (print pra compartilhar por
    fora) — não precisa mais de link/compartilhamento externo, só de
    "baixar como imagem" (usa `html-to-image`, cliente). O "segundo
    painel economizável" também não é uma tela separada: é o MESMO
    painel com um filtro de quais categorias aparecem — a pessoa decide
    o que entra (só ela sabe o que não tem margem pra economizar), e
    pode salvar esse filtro com nome pra acesso rápido
    (`dashboard_filters`, `db/012_dashboard_filters.sql`, isolado por
    household+ledger, RLS). Nova tela `/painel`: resumo por padrão só das
    categorias-mãe (Orçado/Gasto/Restante/barra de progresso agregados,
    cores reaproveitadas do mês), com toggle ▸/▾ pra abrir os valores de
    cada categoria-filha individualmente (pedido explícito do usuário
    2026-09-14: "o Painel deve apresentar, por padrão, apenas as
    categorias mães, sendo possibilitado abrir a visualização dos
    valores por categorias filhas"); quando um filtro salvo exclui uma
    categoria-filha, o total agregado da mãe também muda (soma só as
    filhas visíveis, não o total cheio) — senão o filtro não estaria
    excluindo nada de verdade; clicar em "Gasto" (folha, ou filha
    expandida) expande os lançamentos daquela categoria sem nenhuma
    chamada nova (usa os lançamentos do mês já carregados); toggle
    "Personalizar filtro" mostra os checkboxes das categorias-folha +
    campo pra salvar com nome; chips de filtros salvos com "×" pra
    excluir.
    **Migração confirmada em produção** (2026-09-15).
    **Radar Financeiro** (2026-09-15, sem migração — reaproveita a tabela
    `budgets` já existente): duas peças novas no `/painel`, abaixo da
    tabela de categorias.
    1. Card "🔎 Radar Financeiro" — diagnóstico gerado **sempre sob
       pedido** (botão "Gerar diagnóstico"; nunca automático ao abrir o
       Painel — decisão explícita do usuário pra não gastar chamada de
       IA silenciosamente). Manda pra IA (mesmo modelo/padrão do
       `src/lib/ai/extract.ts`) os números reais de todas as
       categorias-folha do mês (orçado, gasto, status já calculado por
       código — "dentro"/"perto"/"estourado", mesmos limiares 70%/100%
       das cores do Painel) mais o histórico de gasto dos 3 meses
       anteriores por categoria; a IA devolve um diagnóstico curto, até 5
       dicas qualitativas de reorganização e até 3 padrões de consumo
       identificados no histórico. A IA nunca inventa categoria fora da
       lista, e nunca propõe um valor numérico de redistribuição — só
       fala em termos qualitativos.
    2. Card "Redistribuir orçados" — a pessoa escolhe o objetivo do mês
       ("Não estourar a meta" ou "Economizar R$X", meta = orçado total
       atual do mês, por confirmação do usuário) e marca na hora quais
       categorias-folha entram (não reaproveita filtro salvo — escolha
       feita a cada uso, por decisão do usuário), calcula uma prévia
       (antes/depois por categoria) e só depois aplica.
       **Decisão de arquitetura, disclosed deliberadamente**: a conta em
       si (`src/lib/radar/redistribution.ts`, `planRedistribution`) é
       100% determinística — puro JS, sem IA — porque é aritmética exata
       envolvendo dinheiro real; a IA nunca decide nem valida esse
       número, só o diagnóstico em texto. "Não estourar a meta" fecha o
       estouro das categorias selecionadas puxando folga de outras
       selecionadas, proporcional à folga de cada uma, preservando a
       soma orçada do grupo. "Economizar R$X" reduz o orçado das
       selecionadas proporcional à folga, nunca abaixo do que já foi
       gasto no mês. Nos dois casos, se a folga disponível no grupo
       escolhido não for suficiente, a meta é avisada como irrealista
       (mensagem determinística, nunca gerada pela IA) e nada é alterado
       — a pessoa decide se inclui mais categorias ou aceita o resultado
       parcial. `applyBudgetRedistribution` (`src/lib/budgets/service.ts`)
       persiste tudo numa única instrução atômica via `unnest`, mesmo
       padrão do `splitEntry` da Etapa 5. Testes automatizados
       (`tests/redistribution.test.ts`, sem dependência de banco) cobrem
       os dois objetivos, o rateio proporcional e os dois casos de meta
       irrealista.
  - ⬜ Etapa 7 (Navegação/busca/desfazer via audit_log/exportar-importar
    backup/confiabilidade) — não iniciada. Observação: "desfazer" e
    "exportar backup" se sobrepõem com os itens de LGPD (trilha de
    auditoria, exportar meus dados) — ao chegar nessa etapa, decidir se
    são a mesma implementação ou duas coisas separadas.
  - Depois da Etapa 7: cobrança/planos pagos entra só aí, conforme o
    próprio documento — o que a Multi-Família adiantou (cadastro,
    isolamento) já cobre parte disso mais cedo, por decisão explícita do
    usuário de trazer para antes da Etapa 5.
- `sondar-melhorias-multimodal.md` (2026-09-11) — complemento ao roteiro
  acima, ainda não encaixado por prioridade (decisão do usuário, não
  decidida ainda). Resumo de cada seção, pra não perder de vista:
  1. **Ingestão multimodal** — áudio nunca vira lançamento direto, sempre
     rascunho pendente de confirmação; campos novos por lançamento
     (`origem`, `confianca_valor`, `periodo_coberto`); transcrição de áudio
     no próprio celular antes de mandar pra IA; apelido falado ("mercado")
     tratado como chave própria no dicionário de comerciantes, não
     casamento direto com string de fatura.
  2. **Deduplicação e conciliação** — pessoa sempre confirma fusão de
     lançamentos parecidos; só alerta quando as origens são diferentes;
     print que repete período já importado gera uma pergunta agregada, não
     N perguntas; fatura/extrato é sempre a verdade, áudio é sempre
     estimativa (janela ±3 dias, valor ±20%, mesma forma de pagamento);
     chave determinística de duplicata pra mesma origem estruturada.
  3. **Lacunas de registro (dinheiro/Pix)** — sem reconciliação de saldo de
     carteira (descartado). Aviso de queda de lançamentos manuais numa
     categoria + lembrete de recorrente que sumiu, sempre sem sugerir
     valor. Exige 3 meses do mesmo padrão, dispara 1x/mês agregado, com
     opção obrigatória de silenciar por categoria.
  4. **Custo e volume** — teto de extrações por período por usuário,
     pré-checagem barata antes de chamar a IA (imagem ilegível/sem
     transação é recusada antes de custar), recalcular o teto de preço.
  5. **Revisão em lote** — lista com edição rápida + aplicar regra de
     comerciante direto da tela de revisão.
  6. **Backlog pós-lançamento**: recorrentes automáticos (aluguel/
     assinaturas), saldo previsto até fim do mês, exportação CSV/PDF,
     alerta de estouro de categoria.
  7. **Fora de escopo (decidido)**: sem Open Finance/conexão bancária —
     argumento de venda é controle sobre a descrição do gasto, não
     segurança. "Reset financeiro" adiado (não cancelado) — se entrar,
     precisa de `user_id`/escopo de acesso desde já no schema (retrofit
     depois com dado real é caro).
  Princípio que atravessa tudo: **o sistema nunca decide sozinho em caso de
  dúvida** — incerto vai pra "revisar", nunca é lançado silenciosamente.
  - **Status de implementação ("Etapa Multimodal", sequenciada por
    decisão do usuário em 2026-09):**
    1. ✅ Fundação de dados (schema: `amount_confidence`,
       `ai_extraction_logs.ledger_id`/`period_start`/`period_end`,
       `merchant_rules.rule_type`) — `db/008_multimodal_foundation.sql`.
    2. ✅ Áudio como rascunho — botão "🎤 Falar" (só mobile), dita no
       teclado, sempre passa pela revisão normal antes de salvar.
    3. ✅ Apelido falado no dicionário — `rule_type` isola apelido falado
       de padrão de fatura (nunca colidem), invisível na UI (continua
       "Salvar regra" pros dois casos, por decisão do usuário).
    4. ✅ Custo e volume — teto de 300 extrações/mês por household
       (`src/lib/ai/limits.ts`, checado em `/api/ai/extract` antes de
       qualquer chamada de IA); pré-checagem barata com Haiku
       (`precheckImage` em `src/lib/ai/extract.ts`) recusa imagem
       ilegível ou sem lançamento antes de rodar a extração cara (Opus).
    5. 🟡 Deduplicação e conciliação real — hierarquia de fontes (seção
       2.3) implementada: quando chega um lançamento de fatura/texto, o
       sistema procura um rascunho de áudio pendente (`amount_confidence
       = 'approximate'`) com janela de ±3 dias, valor dentro de ±20% e
       mesma forma de pagamento (`findReconciliationCandidate`/
       `reconcileEntry` em `src/lib/entries/service.ts`); achou → funde
       (substitui valor/data pelos da fatura, marca `exact`), mantendo
       categoria e forma de pagamento já atribuídas; mais de um candidato
       → nunca decide sozinho, cria como novo lançamento sinalizado pra
       revisão. A pessoa vê o aviso na tela de revisão antes de salvar e
       pode escolher "manter os dois separados". Escopo restante da seção
       2, deliberadamente deixado pra depois (avisado ao usuário, não
       cortado silenciosamente): 2.2 "print repetido = uma pergunta
       agregada" (depende de calcular `period_start`/`period_end` na
       extração de imagem, ainda não preenchido — ver sub-etapa 1) e 2.4
       "chave determinística" mais estrita pra duplicata de mesma origem
       estruturada (hoje ainda usa o `checkPossibleDuplicate` mais simples
       de categoria+valor+mês da Etapa 3).
       Adição: `financial_entries.audio_confirmed_at`
       (`db/009_audio_confirmation.sql`) marca de forma persistente quando
       essa fusão aconteceu — antes só dava pra ver no instante do aviso
       na tela de revisão. UI mostra um "🔄" na lista de Lançamentos.
       Pensado pra deixar validar com uso real (falar gastos normalmente
       e depois processar a fatura de verdade) antes de qualquer uso
       comercial, sem precisar montar um roteiro de teste artificial.
       **Migração confirmada em produção** (2026-09-15).
    6. 🟡 Lacunas de registro (dinheiro/Pix) — `payment_sources.leaves_no_paper_trail`
       (marcado explicitamente pela pessoa ao criar/editar uma forma de
       pagamento — nunca adivinhado por nome) + `categories.gap_alerts_silenced_at`
       (`db/010_gap_warnings.sql`). `findGapWarnings`
       (`src/lib/gap-warnings/service.ts`) exige 3 meses seguidos de
       atividade em dinheiro/Pix numa categoria antes de avisar (seção
       3.3): mês atual sem nenhum lançamento → aviso "missing" (seção
       3.2); mês atual com menos da metade da média anterior → aviso
       "drop" (seção 3.1). Nunca sugere valor. Aparece como banner no
       orçamento Principal, com "Lançar agora" (abre o formulário já com
       a categoria certa, campo de valor vazio) e "Não me avise mais"
       (obrigatório, por categoria, persistente).
       **Migração confirmada em produção** (2026-09-15).
    7. ✅ Revisão em lote — nova tela `/review-queue` ("Revisão" no menu,
       com contador de pendentes) junta TODO lançamento sinalizado
       (`needs_review`/`possible_duplicate`) de qualquer mês/orçamento
       num só lugar — `listEntriesForReview` em
       `src/lib/entries/service.ts`. Corrigiu uma lacuna real: até aqui
       `review_status` nunca mudava depois de criado (nada limpava a
       flag), então a fila só cresceria pra sempre; agora editar um
       lançamento sinalizado limpa a flag automaticamente
       (`updateEntry`), e "Confirmar sem alterar" (`markEntryReviewed`)
       cobre o caso de já estar correto do jeito que está. "Salvar regra"
       direto da lista, igual à tela de revisão pós-extração (mesma
       lógica de `rule_type` por origem do lançamento).

  **Etapa Multimodal concluída** (sub-etapas 1-7). Escopo deliberadamente
  adiado, não esquecido: seção 2.2 (print repetido = pergunta agregada,
  depende de period_start/period_end nunca preenchidos) e seção 2.4
  (chave de duplicata mais rígida pra mesma origem estruturada).

## Melhorias extras pedidas fora do roteiro sequenciado

- ✅ **Seletor de emoji nas categorias** (2026-09-14) — a tela de
  categorias ganhou um seletor de ícone (sugestões + campo pra colar
  qualquer emoji) na criação/edição; o Painel só mostra o emoji
  escolhido ali, nunca adivinha por palavra-chave no nome.
- ✅ **Filtro de vários orçamentos ao mesmo tempo** (2026-10-04) — pedido
  do usuário: poder ver, por exemplo, quanto saiu do Cartão somando
  vários orçamentos de uma vez, já que antes só dava pra olhar um
  orçamento por vez. Primeira tentativa criou uma seção separada
  ("Visão combinada de orçamentos"); o usuário corrigiu — queria só
  **mais um filtro dentro de Lançamentos**, chamado "Orçamentos", não um
  bloco novo. Reimplementado assim:
  - `/installment-plans`: o antigo seletor de orçamento (link, um só por
    vez) virou checkboxes (`LedgerFilter`, `src/app/ledger-filter.tsx`,
    reaproveitado pelas duas telas). Com mais de um marcado, a lista de
    parcelamentos e a projeção de parcelas combinam os planos dos
    orçamentos escolhidos numa lista só, cada linha mostrando de qual
    orçamento é.
  - `/` (Lançamentos/mês), painel Principal: novo filtro "Orçamentos" na
    MESMA linha de filtros que já existia (Categoria/Forma/Descrição/
    Data) — checkboxes de cada orçamento, com liberdade total pra marcar
    qualquer combinação (inclusive desmarcar o deste próprio painel; só
    não deixa chegar a zero marcados). Versão inicial travava o
    checkbox do próprio orçamento — corrigido a pedido do usuário
    (2026-10-04) pra deixar todos clicáveis. Marcar outro combina os
    lançamentos dele na mesma tabela, com uma etiqueta do nome do
    orçamento ao lado da descrição pra distinguir de qual orçamento
    cada linha veio. Não mexe na árvore de categorias/orçado nem no
    "Total por forma de pagamento" daquele
    painel — é só mais um filtro de lançamentos, como pedido.
  - **Decisão de arquitetura**: formas de pagamento são uma dimensão do
    household, compartilhada entre orçamentos (`payment_sources` não
    tem `ledger_id` — ver `db/003_ledgers.sql`), então combinar
    lançamentos de "Cartão" entre orçamentos nunca é uma junção
    arriscada por nome — é sempre o mesmo `payment_source_id`.
  - `listEntries`, `listInstallmentPlans` e `getInstallmentForecastGrid`
    agora aceitam um `ledgerId` ou uma lista deles (`string | string[]`)
    — compatível com todo código existente, que continua passando um
    único id. `getMonthTotals`/`getPaymentSourceTotals` também ganharam
    esse suporte (mesmo padrão, mesmo arquivo) mas não têm chamador
    ainda — nenhuma tela pediu somar o total geral ou "Total por forma
    de pagamento" entre orçamentos, só a lista de lançamentos.
  - Sem migração — nenhuma coluna ou tabela nova, só consultas que agora
    aceitam `ledger_id = ANY($lista)`.
  - Testes automatizados cobrindo a soma entre orçamentos em
    `tests/budget-summary.test.ts`, `tests/entries.test.ts` e
    `tests/installment-plans.test.ts` (dependem de banco — não puderam
    rodar neste sandbox, mesma limitação de sempre).
- 🟡 **Bug: só o orçamento Principal "puxava" as parcelas pro mês seguinte**
  (relatado 2026-10-05, investigado e parcialmente corrigido no mesmo
  dia). Usuário criou um parcelamento noutro orçamento e, quando o mês
  virou de verdade (cron automático, não o botão de teste), a parcela
  seguinte nunca apareceu — só a do Principal avançou.
  Revisão de ponta a ponta (criação do plano, resolução de categoria/
  orçamento, avanço mensal) não achou nenhum trecho que trate o
  Principal diferente dos demais. Causa mais provável encontrada:
  `advanceInstallmentsForMonth` varre TODOS os planos de TODOS os
  orçamentos/households numa passada só, mas processava cada um sem
  isolamento — um erro não tratado num plano (categoria num estado
  inesperado, valor inválido, falha pontual de banco) interrompia o
  laço inteiro, deixando os planos SEGUINTES sem avançar naquele mês
  (e sem nenhum aviso — a função só rejeitava, virando um 500 silencioso
  pro cron). Como não há ORDER BY na consulta, não dá pra garantir que
  o Principal sempre venha primeiro, mas é consistente com o sintoma
  relatado. **Corrigido**: cada plano agora roda dentro de um try/catch
  próprio (`src/lib/installment-plans/service.ts`) — uma falha vira uma
  entrada em `errors` (nunca interrompe os demais), a função retorna
  `{ created, failed, errors }` em vez de só `{ created }`, e o botão
  "Avançar parcelas pra esse mês" mostra quantos falharam (detalhe no
  console). Teste automatizado em
  `tests/installment-plans.test.ts` força um plano com valor inválido
  (violação do `CHECK (amount > 0)`) ao lado de um plano bom e confirma
  que o bom avança mesmo assim.
  **Ainda não confirmado 100%** — não tenho acesso ao banco de produção
  pra verificar se essa foi de fato a causa (SQL de diagnóstico foi
  passado ao usuário, resposta pendente). **Ação pendente do usuário**:
  depois do deploy, voltar em `/installment-plans`, marcar o orçamento
  afetado e clicar "Avançar parcelas pra esse mês" pro mês que ficou
  faltando (ex: outubro) pra recuperar a parcela que não foi criada —
  o avanço automático detecta e cria normalmente mesmo atrasado, mas
  isso não acontece sozinho, precisa desse clique manual uma vez.
- ✅ **Tela de Lançamentos separada visualmente do filtro/lista** (2026-10-05)
  — pedido do usuário com captura de tela marcando onde o bloco de
  lançar devia terminar. Antes "Lançamentos" (título + botões +NOVO/
  Imagem/Foto/Falar + formulário de novo lançamento) e "Filtrar
  lançamentos" (filtros + tabela) eram um único card. Agora são dois
  cards separados: o de lançar ganhou fundo `bg-accent-light` (verde
  bem claro, já parte da paleta — mesmo tom usado em chips selecionados
  no Painel) pra se diferenciar sem destoar; o de filtro/lista continua
  branco (`bg-card`), como todos os outros cards da tela.
  Confirmado nessa mesma conversa: lançar já só acontece pela tela
  Geral (Principal) — os orçamentos auxiliares (painéis recolhíveis)
  nunca tiveram os botões de lançar/IA, só visualizam; o formulário da
  tela Geral sempre teve um seletor de orçamento pra mandar o
  lançamento pra qualquer um deles. O usuário perguntou se não seria
  melhor assim — já é, não precisou mudar nada de funcional aqui.
- ✅ **Painel: cores por coluna pra separar Orçado/Gasto/Restante**
  (2026-10-06, pedido com captura de tela anotada). Orçado virou
  preto e negrito ("imobilidade" — valor que só muda por edição
  manual). Gasto virou uma pílula vermelha (`bg-rust-light`/`text-rust`,
  par já usado em erro/exclusão no resto do app) com sinal de menos
  (`formatBRL(-gasto)`, deixa o `Intl.NumberFormat` posicionar o sinal
  certo pro pt-BR) — exceto quando o gasto é zero, que fica em texto
  simples cinza (nada foi gasto, não tem por que destacar). Restante
  passou a usar a MESMA cor de status do Progresso
  (`statusColor(gasto, orcado)`, já existia) em vez da lógica antiga
  de "negativo = vermelho fixo, positivo = azul fixo" — como pedido,
  "deve mudar de cor junto seguindo as cores da coluna progresso". A
  pílula do Restante é gerada com `color-mix()` a partir dessa mesma
  cor (fundo claro, texto escurecido) em vez de depender de um token
  novo por status; o texto é escurecido (não a cor pura) porque
  `--status-yellow` sozinho não tem contraste suficiente como texto
  numa pílula clara.
- ✅ **"Forma" renomeado para "Meio" + novo filtro "Modalidade"**
  (2026-10-13). Pedido do usuário: o que hoje se chama "forma" (forma
  de pagamento — cartão, boleto, pix etc.) passa a se chamar "Meio" em
  todo o app, não só no filtro de Lançamentos. Renomeado em:
  nav (`Formas` → `Meios`), título da tela `/payment-sources`
  (`Formas de pagamento` → `Meios de pagamento`), botão/placeholder/
  mensagem vazia de `payment-source-manager.tsx`, mensagens de erro em
  `src/lib/payment-sources/service.ts` ("já existe", "não encontrada"),
  rótulo e opção do seletor no filtro e na tabela de Lançamentos
  (`month-view.tsx`), no modal de revisão (`review-modal.tsx`), na fila
  de revisão (`review-queue-manager.tsx`) e na projeção de parcelas
  (`installment-forecast.tsx`). **Decisão de escopo**: só o texto
  exibido mudou — identificadores internos (`paymentSourceId`,
  `PaymentSourceRow`, tabela `payment_sources`) continuam com o nome
  antigo, já que o pedido foi sobre como a funcionalidade é chamada pro
  usuário, não um reflexo de banco/código. Também não mexi na política
  de privacidade (menciona "formas de pagamento" ao listar categorias
  de dados) — mudar texto legal pede controle de versão
  (`PRIVACY_POLICY_VERSION`), fora do escopo deste pedido.
  Novo filtro **Modalidade** (À vista / Parcelado) adicionado na mesma
  linha de filtros de Lançamentos, ao lado de Meio — é puramente
  client-side: `entries` já trazem `installment_plan_id`, então o
  filtro só compara se esse campo é nulo (à vista) ou preenchido
  (parcelado), sem precisar de nenhuma mudança de API/banco.
- 🟡 **Buscador de lançamentos duplicados** (2026-10-19) — botão
  "🔍 Buscar duplicados" no card de Filtrar lançamentos (um por
  orçamento, igual ao filtro de Modalidade). Sob demanda (nunca
  automático, mesma filosofia do Radar Financeiro), varre TODOS os
  meses daquele orçamento (não só o mês aberto na tela) atrás de pares
  suspeitos, por dois critérios independentes (`findDuplicateCandidates`,
  `src/lib/entries/service.ts`):
  - **Mesma categoria + valor idêntico + mesmo mês** — mesmo critério que
    já existia em `checkPossibleDuplicate` (usado só na hora de criar um
    lançamento novo via IA), agora aplicado pra achar TODOS os pares já
    existentes na base.
  - **Descrição parecida + valor dentro de ±20% + data dentro de 3 dias**
    — mesma tolerância que `findReconciliationCandidate` já usa pra
    fundir rascunho de áudio com fatura; reaproveita `normalizeStr`/
    `fuzzyMatch` (`src/lib/text/normalize.ts`), já usado pra regras de
    estabelecimento.
  - Nunca junta duas parcelas diferentes da mesma compra (mesmo
    `installment_plan_id`) nem partes da mesma divisão (mesmo
    `split_group_id`) — pedido explícito do usuário pras parcelas; a
    exclusão de divisão foi extensão minha pelo mesmo motivo (lançamentos
    múltiplos legítimos de uma única compra).
  - Cada par mostra os dois lançamentos lado a lado com dois botões:
    **Ignorar** (marca o par como "não é duplicado" pra sempre — nunca
    mais reaparece em buscas futuras) e **Excluir** em cada lançamento
    (reaproveita a mesma exclusão da tabela de Lançamentos normal).
    "Ignorar" é persistido (não é só escondido na tela) porque o usuário
    pediu a ação como parte do fluxo normal, não como atalho de sessão —
    mesmo padrão de "Não me avise mais" dos avisos de lacuna de registro.
  - **Nova tabela `duplicate_dismissals`** (`db/013_duplicate_dismissals.sql`,
    **AINDA NÃO APLICADA EM PRODUÇÃO** — precisa rodar manualmente no
    Neon antes do próximo deploy valer pra essa funcionalidade) — guarda
    os pares ignorados (`entry_id_a < entry_id_b` em ordem canônica,
    única por par), RLS por household igual às demais tabelas.
  - Testes em `tests/entries.test.ts` (descreve
    "buscador de lançamentos duplicados") cobrindo os dois critérios, a
    exclusão de parcelas da mesma compra e o "ignorar" persistente —
    dependem de banco, não puderam rodar neste sandbox (mesma limitação
    de sempre).
- 🟡 **Mês financeiro configurável** (2026-12-12) — bug relatado pelo
  usuário: compras de 1/dez foram lançadas em "Dezembro" mesmo com o
  usuário ainda na tela de novembro, porque o Sondar sempre bucketizava
  por mês de calendário puro a partir de `entry_date`. O mês financeiro
  do usuário é ajustado pela data de fechamento do cartão, não coincide
  com o mês de calendário. Pedido explícito do usuário sobre onde/como:
  "o Topo do painel ter a opção para eu colocar data de início e fim do
  mês financeiro" — controle fica em `/painel`, um link recolhido
  ("Mês financeiro: DD/MM até DD/MM · ajustar") que abre um campo de
  data pra "Início"; o "Fim" é só texto calculado (a janela sempre tem a
  duração de um mês de calendário, só deslocada).
  - **Fórmula** (mesma nos dois lados, documentada em
    `db/014_financial_month.sql` e `src/lib/date.ts`): pra lançamento
    normal, `mês financeiro = date_trunc('month', entry_date - (dia_início - 1))`
    — calculado na hora da consulta, nunca gravado por lançamento, então
    mudar o dia de início reclassifica o histórico inteiro
    automaticamente, sem backfill. Com dia de início = 1 (padrão),
    equivale exatamente ao mês de calendário — zero mudança de
    comportamento até alguém configurar um dia diferente.
  - **Parcelas de parcelamento ficam de fora da regra, por exigência
    explícita do usuário**: continuam 100% sequenciais
    (`anchor_month + (número_da_parcela - 1)`, `installment_entry_month`
    em `db/014_financial_month.sql`), nunca usam `entry_date` nem o dia
    de início configurado. A lógica de geração/avanço de parcelas em
    `src/lib/installment-plans/service.ts` já era assim desde antes —
    não precisou de nenhuma mudança.
  - **Escopo**: um único ajuste por household (não por orçamento/ledger)
    — decisão minha, não confirmada explicitamente com o usuário (ele
    falou em "meu mês financeiro", no singular). Fácil de revisitar se
    algum dia precisar ser por orçamento.
  - Dia de início limitado a 1-28 (evita ambiguidade em fevereiro/meses
    curtos).
  - Views `month_totals`/`payment_source_month_summary` reescritas
    (`CREATE OR REPLACE VIEW`, mesma coluna `month` de saída — zero
    mudança em `getMonthTotals`/`getPaymentSourceTotals`); `listEntries`,
    `getCategoryMonthSummary` e `findGapWarnings` atualizados pra usar a
    mesma fórmula via SQL. Avisos de lacuna (`findGapWarnings`)
    deliberadamente não têm o desvio de parcelamento — só disparam pra
    formas marcadas `leaves_no_paper_trail` (dinheiro/Pix), que
    estruturalmente nunca têm parcelamento.
  - **Nova tabela**: nenhuma — só uma coluna nova,
    `households.financial_month_start_day` (default 1).
  - **Nova migração `db/014_financial_month.sql`, AINDA NÃO APLICADA EM
    PRODUÇÃO** — precisa rodar manualmente no Neon antes do próximo
    deploy valer pra essa funcionalidade (mesmo fluxo manual de sempre).
  - Testes puros em `tests/date.test.ts` cobrindo a fórmula de
    deslocamento de mês e de janela de datas (incluindo virada de ano),
    sem dependência de banco — já passam no sandbox. A parte com banco
    (`listEntries`/`getCategoryMonthSummary`/`findGapWarnings`
    reclassificando por dia de início) ainda não tem teste automatizado
    dedicado — fica pendente.
