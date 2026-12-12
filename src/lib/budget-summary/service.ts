import { dbForHousehold } from "@/lib/db";
import { monthToDbDate } from "@/lib/date";
import { getFinancialMonthStartDay } from "@/lib/households/service";
import type { CategoryType } from "@/lib/categories/service";

type SummaryRow = {
  id: string;
  parent_id: string | null;
  name: string;
  color: string | null;
  icon: string | null;
  category_type: CategoryType;
  gasto: string | null;
  orcado: string | null;
};

export type CategorySummaryNode = {
  id: string;
  name: string;
  color: string | null;
  icon: string | null;
  categoryType: CategoryType;
  gasto: number;
  orcado: number;
  /** Only set for a group (has children): entries/budget logged directly on
   * the parent, e.g. left over from before it had subcategories. Shown as
   * the "↳ Sem subcategoria" row, and only when non-zero. */
  direct: { gasto: number; orcado: number } | null;
  children: CategorySummaryNode[];
};

/**
 * Categoria x gasto for a month, scoped to one ledger, following
 * services/budgetSummary.ts from sondar-full-build-instructions.md section
 * 3.4: a group's total is the sum of its children PLUS any entries/budget
 * still sitting directly on the parent (orphaned when a category gains
 * subcategories after already having entries) — never just the children, or
 * that amount silently disappears.
 */
export async function getCategoryMonthSummary(
  householdId: string,
  ledgerId: string,
  monthKey: string,
): Promise<CategorySummaryNode[]> {
  const monthDate = monthToDbDate(monthKey);
  const startDay = await getFinancialMonthStartDay(householdId);

  const { rows } = await dbForHousehold<SummaryRow>(
    householdId,
    `SELECT
       c.id, c.parent_id, c.name, c.color, c.icon, c.category_type,
       e.gasto, b.amount AS orcado
     FROM categories c
     LEFT JOIN (
       SELECT fe.category_id, SUM(fe.amount) AS gasto
       FROM financial_entries fe
       LEFT JOIN installment_plans ip ON ip.id = fe.installment_plan_id
       WHERE fe.household_id = $1 AND fe.ledger_id = $2 AND fe.entry_type = 'expense' AND fe.deleted_at IS NULL
         AND (
           CASE
             WHEN fe.installment_plan_id IS NOT NULL THEN installment_entry_month(ip.anchor_month, fe.installment_number)
             ELSE financial_month_key(fe.entry_date, $4::int)
           END
         ) = $3::date
       GROUP BY fe.category_id
     ) e ON e.category_id = c.id
     LEFT JOIN budgets b ON b.category_id = c.id AND b.month = $3::date
     WHERE c.household_id = $1 AND c.ledger_id = $2 AND c.deleted_at IS NULL
     ORDER BY lower(immutable_unaccent(c.name)) ASC`,
    [householdId, ledgerId, monthDate, startDay],
  );

  type WorkingNode = Omit<CategorySummaryNode, "children"> & {
    parentId: string | null;
    ownGasto: number;
    ownOrcado: number;
    children: WorkingNode[];
  };
  const byId = new Map<string, WorkingNode>();

  for (const row of rows) {
    byId.set(row.id, {
      id: row.id,
      name: row.name,
      color: row.color,
      icon: row.icon,
      categoryType: row.category_type,
      parentId: row.parent_id,
      ownGasto: Number(row.gasto ?? 0),
      ownOrcado: Number(row.orcado ?? 0),
      gasto: 0,
      orcado: 0,
      direct: null,
      children: [],
    });
  }

  const roots: WorkingNode[] = [];
  for (const node of byId.values()) {
    if (node.parentId && byId.has(node.parentId)) {
      byId.get(node.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }

  for (const root of roots) {
    if (root.children.length > 0) {
      const childGasto = root.children.reduce((s, c) => s + c.ownGasto, 0);
      const childOrcado = root.children.reduce((s, c) => s + c.ownOrcado, 0);
      root.gasto = childGasto + root.ownGasto;
      root.orcado = childOrcado + root.ownOrcado;
      if (root.ownGasto > 0 || root.ownOrcado > 0) {
        root.direct = { gasto: root.ownGasto, orcado: root.ownOrcado };
      }
      for (const child of root.children) {
        child.gasto = child.ownGasto;
        child.orcado = child.ownOrcado;
      }
    } else {
      root.gasto = root.ownGasto;
      root.orcado = root.ownOrcado;
    }
  }

  const rank = (t: CategoryType) => (t === "normal" ? 0 : t === "reserve" ? 1 : 2);
  roots.sort((a, b) => rank(a.categoryType) - rank(b.categoryType));

  return roots;
}

/**
 * Aceita um ou vários ledgerIds — pedido do usuário pra conseguir ver, por
 * exemplo, "quanto eu gastei de Cartão" somando vários orçamentos de uma
 * vez. payment_sources é dimensão do household (compartilhada entre
 * orçamentos — ver db/003_ledgers.sql), então o mesmo payment_source_id
 * nunca é ambíguo entre ledgers: somar é sempre uma soma de verdade, nunca
 * uma junção arriscada por nome. Categorias/orçados continuam
 * propositalmente de fora dessa agregação — cada ledger tem sua própria
 * árvore de categorias independente, então não há uma forma correta e
 * automática de somar "Mercado" de um orçamento com "Mercado" de outro.
 */
export async function getMonthTotals(
  householdId: string,
  ledgerId: string | string[],
  monthKey: string,
): Promise<{ gastoTotal: number; creditosTotal: number }> {
  const ledgerIds = Array.isArray(ledgerId) ? ledgerId : [ledgerId];
  const monthDate = monthToDbDate(monthKey);
  const { rows } = await dbForHousehold<{ gasto_total: string | null; creditos_total: string | null }>(
    householdId,
    `SELECT SUM(gasto_total) AS gasto_total, SUM(creditos_total) AS creditos_total
     FROM month_totals
     WHERE household_id = $1 AND ledger_id = ANY($2::uuid[]) AND month = $3::date`,
    [householdId, ledgerIds, monthDate],
  );
  return {
    gastoTotal: Number(rows[0]?.gasto_total ?? 0),
    creditosTotal: Number(rows[0]?.creditos_total ?? 0),
  };
}

export type PaymentSourceTotal = {
  paymentSourceId: string;
  paymentSourceName: string;
  total: number;
};

export async function getPaymentSourceTotals(
  householdId: string,
  ledgerId: string | string[],
  monthKey: string,
): Promise<PaymentSourceTotal[]> {
  const ledgerIds = Array.isArray(ledgerId) ? ledgerId : [ledgerId];
  const monthDate = monthToDbDate(monthKey);
  const { rows } = await dbForHousehold<{ payment_source_id: string; payment_source_name: string; total: string }>(
    householdId,
    `SELECT payment_source_id, payment_source_name, SUM(total) AS total
     FROM payment_source_month_summary
     WHERE household_id = $1 AND ledger_id = ANY($2::uuid[]) AND month = $3::date
     GROUP BY payment_source_id, payment_source_name
     ORDER BY payment_source_name ASC`,
    [householdId, ledgerIds, monthDate],
  );
  return rows.map((r) => ({
    paymentSourceId: r.payment_source_id,
    paymentSourceName: r.payment_source_name,
    total: Number(r.total),
  }));
}
