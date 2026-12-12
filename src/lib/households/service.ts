import { dbForHousehold } from "@/lib/db";

/**
 * households fica FORA do RLS por design (ver db/006_rls.sql — "households é
 * o próprio dono do dado"), então o filtro `WHERE id = $1` abaixo é a única
 * coisa que impede ler/gravar o household errado — nunca confiar só na
 * sessão de dbForHousehold pra isolar essa tabela específica.
 */
export async function getFinancialMonthStartDay(householdId: string): Promise<number> {
  const { rows } = await dbForHousehold<{ financial_month_start_day: number }>(
    householdId,
    `SELECT financial_month_start_day FROM households WHERE id = $1`,
    [householdId],
  );
  return rows[0]?.financial_month_start_day ?? 1;
}

export type SetFinancialMonthStartDayResult =
  | { status: "updated" }
  | { status: "error"; message: string };

export async function setFinancialMonthStartDay(
  householdId: string,
  day: number,
): Promise<SetFinancialMonthStartDayResult> {
  if (!Number.isInteger(day) || day < 1 || day > 28) {
    return { status: "error", message: "O dia de início precisa ser um número inteiro entre 1 e 28." };
  }
  await dbForHousehold(
    householdId,
    `UPDATE households SET financial_month_start_day = $2 WHERE id = $1`,
    [householdId, day],
  );
  return { status: "updated" };
}
