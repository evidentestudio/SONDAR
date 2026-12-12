-- ---------------------------------------------------------------------------
-- Mês financeiro configurável (pedido fora do roteiro sequenciado, 2026-12-12)
-- ---------------------------------------------------------------------------
-- Problema relatado pelo usuário: seu mês financeiro não coincide com o mês
-- de calendário (ele ajusta pela data de fechamento do cartão) — uma compra
-- feita em 1º de dezembro, pra ele, ainda é "Novembro", mas o Sondar sempre
-- classificou pela data de calendário pura.
--
-- Solução: `households.financial_month_start_day` (1 a 28, default 1 — ou
-- seja, nenhum household existente muda de comportamento até configurar
-- explicitamente). O mês financeiro de um lançamento é SEMPRE calculado a
-- partir da entry_date real — nunca gravado — então mudar esse número
-- reclassifica automaticamente todo o histórico já lançado, sem backfill.
--
-- Exceção deliberada: parcelas de parcelamento (installment_plan_id
-- preenchido) NUNCA passam por essa conta. O mês delas é sempre
-- anchor_month + (installment_number - 1), sequencial, exatamente como já
-- funcionava antes desta migração — pedido explícito do usuário ("é preciso
-- cuidado para as compras parceladas... independente da data de lançamento").
-- advanceInstallmentsForMonth continua carimbando o dia 1 do mês de
-- calendário certo em entry_date; isso nunca entra na conta de
-- financial_month_key, só installment_entry_month usa anchor_month/número.

ALTER TABLE households
  ADD COLUMN financial_month_start_day INTEGER NOT NULL DEFAULT 1
  CHECK (financial_month_start_day BETWEEN 1 AND 28);
-- Limite de 28 (não 31) evita qualquer ambiguidade com meses curtos
-- (fevereiro) — cobre a esmagadora maioria dos dias de fechamento de fatura
-- reais sem precisar de lógica especial de "rolar pro último dia do mês".

-- Mês financeiro de uma data de calendário comum: desloca a data pra trás
-- (start_day - 1) dias e toma o mês resultante. Com start_day = 1 isso é
-- idêntico a date_trunc('month', entry_date) — comportamento de sempre.
CREATE OR REPLACE FUNCTION financial_month_key(p_entry_date DATE, p_start_day INT)
RETURNS DATE AS $$
  SELECT date_trunc('month', p_entry_date - (p_start_day - 1))::date
$$ LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT;

-- Mês financeiro de uma parcela de parcelamento: sequencial a partir da
-- âncora do plano, nunca pela data real de entry_date.
CREATE OR REPLACE FUNCTION installment_entry_month(p_anchor_month DATE, p_installment_number INT)
RETURNS DATE AS $$
  SELECT (p_anchor_month + ((p_installment_number - 1) || ' months')::interval)::date
$$ LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT;

-- As duas views abaixo trocam date_trunc('month', e.entry_date) pela mesma
-- lógica híbrida (financial_month_key pra lançamentos normais,
-- installment_entry_month pra parcelas) — a coluna `month` continua com o
-- mesmo nome/tipo/posição, então getMonthTotals/getPaymentSourceTotals (em
-- src/lib/budget-summary/service.ts) não precisam de nenhuma mudança.
CREATE OR REPLACE VIEW month_totals AS
SELECT
  e.household_id,
  e.ledger_id,
  CASE
    WHEN e.installment_plan_id IS NOT NULL THEN installment_entry_month(ip.anchor_month, e.installment_number)
    ELSE financial_month_key(e.entry_date, h.financial_month_start_day)
  END AS month,
  SUM(e.amount) FILTER (WHERE e.entry_type = 'expense' AND c.category_type = 'normal') AS gasto_total,
  SUM(e.amount) FILTER (WHERE e.entry_type = 'income') AS creditos_total
FROM financial_entries e
LEFT JOIN categories c ON c.id = e.category_id
LEFT JOIN installment_plans ip ON ip.id = e.installment_plan_id
JOIN households h ON h.id = e.household_id
WHERE e.deleted_at IS NULL
GROUP BY e.household_id, e.ledger_id,
  CASE
    WHEN e.installment_plan_id IS NOT NULL THEN installment_entry_month(ip.anchor_month, e.installment_number)
    ELSE financial_month_key(e.entry_date, h.financial_month_start_day)
  END;

CREATE OR REPLACE VIEW payment_source_month_summary AS
SELECT
  ps.household_id,
  e.ledger_id,
  ps.id AS payment_source_id,
  ps.name AS payment_source_name,
  CASE
    WHEN e.installment_plan_id IS NOT NULL THEN installment_entry_month(ip.anchor_month, e.installment_number)
    ELSE financial_month_key(e.entry_date, h.financial_month_start_day)
  END AS month,
  SUM(e.amount) AS total
FROM financial_entries e
JOIN payment_sources ps ON ps.id = e.payment_source_id
LEFT JOIN installment_plans ip ON ip.id = e.installment_plan_id
JOIN households h ON h.id = ps.household_id
WHERE e.deleted_at IS NULL AND e.entry_type = 'expense'
GROUP BY ps.household_id, e.ledger_id, ps.id, ps.name,
  CASE
    WHEN e.installment_plan_id IS NOT NULL THEN installment_entry_month(ip.anchor_month, e.installment_number)
    ELSE financial_month_key(e.entry_date, h.financial_month_start_day)
  END;
