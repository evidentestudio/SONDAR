/**
 * Months are represented as plain "YYYY-MM" strings everywhere in the app
 * (API payloads, service functions) — never as JS Date objects — to avoid
 * timezone-shift bugs around month boundaries. Only monthToDbDate() crosses
 * into an actual DATE string for Postgres (always day 1, UTC-agnostic).
 */

const MONTH_KEY_RE = /^\d{4}-\d{2}$/;

export function isValidMonthKey(value: string): boolean {
  if (!MONTH_KEY_RE.test(value)) return false;
  const month = Number(value.slice(5, 7));
  return month >= 1 && month <= 12;
}

export function monthToDbDate(monthKey: string): string {
  if (!isValidMonthKey(monthKey)) throw new Error(`Invalid month key: ${monthKey}`);
  return `${monthKey}-01`;
}

export function dbDateToMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export function currentMonthKey(): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export function addMonthsToKey(monthKey: string, delta: number): string {
  if (!isValidMonthKey(monthKey)) throw new Error(`Invalid month key: ${monthKey}`);
  const year = Number(monthKey.slice(0, 4));
  const month = Number(monthKey.slice(5, 7));
  const totalMonths = year * 12 + (month - 1) + delta;
  const newYear = Math.floor(totalMonths / 12);
  const newMonth = (totalMonths % 12) + 1;
  return `${newYear}-${String(newMonth).padStart(2, "0")}`;
}

/** How many months lie between two month keys (positive when `toKey` is later). */
export function monthsBetween(fromKey: string, toKey: string): number {
  if (!isValidMonthKey(fromKey) || !isValidMonthKey(toKey)) {
    throw new Error(`Invalid month key: ${fromKey} / ${toKey}`);
  }
  const fromTotal = Number(fromKey.slice(0, 4)) * 12 + (Number(fromKey.slice(5, 7)) - 1);
  const toTotal = Number(toKey.slice(0, 4)) * 12 + (Number(toKey.slice(5, 7)) - 1);
  return toTotal - fromTotal;
}

export function previousMonthKey(monthKey: string): string {
  return addMonthsToKey(monthKey, -1);
}

export function nextMonthKey(monthKey: string): string {
  return addMonthsToKey(monthKey, 1);
}

const MONTH_NAMES_PT = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

export function formatMonthLabel(monthKey: string): string {
  if (!isValidMonthKey(monthKey)) return monthKey;
  const year = monthKey.slice(0, 4);
  const month = Number(monthKey.slice(5, 7));
  return `${MONTH_NAMES_PT[month - 1]} de ${year}`;
}

/**
 * Mês financeiro configurável (households.financial_month_start_day, 1-28,
 * default 1) — pedido do usuário: seu mês financeiro não coincide com o mês
 * de calendário (ajusta pela data de fechamento do cartão). Em vez de gravar
 * um "mês" por lançamento, tudo é recalculado a partir da entry_date real —
 * mudar o dia de início reclassifica o histórico inteiro automaticamente, sem
 * backfill. Mesma fórmula do lado do banco (financial_month_key em
 * db/014_financial_month.sql) — as duas precisam concordar sempre.
 *
 * NÃO se aplica a parcelas de parcelamento: essas usam sempre
 * anchor_month + (installment_number - 1), sequencial, nunca a data real de
 * lançamento (ver installment_entry_month, mesma migração) — tratado só no
 * SQL das consultas, essas funções JS aqui são só pra lançamentos normais e
 * pra decidir qual mês mostrar por padrão ao abrir a tela.
 *
 * Com startDay = 1 todas as funções abaixo são idênticas ao mês de
 * calendário puro — comportamento de sempre, zero mudança até alguém
 * configurar um dia diferente.
 */
export function financialMonthKeyForDate(dateStr: string, startDay: number): string {
  const [y, m, d] = dateStr.slice(0, 10).split("-").map(Number);
  const shifted = new Date(Date.UTC(y, m - 1, d - (startDay - 1)));
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export function currentFinancialMonthKey(startDay: number): string {
  const now = new Date();
  const todayStr = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}-${String(
    now.getUTCDate(),
  ).padStart(2, "0")}`;
  return financialMonthKeyForDate(todayStr, startDay);
}

/** As datas reais (YYYY-MM-DD, `end` inclusivo) que a janela de um mês
 * financeiro cobre — usado só pra EXIBIR "de DD/MM até DD/MM" na tela, as
 * consultas usam financial_month_key/installment_entry_month direto no SQL. */
export function financialMonthWindow(monthKey: string, startDay: number): { start: string; end: string } {
  if (!isValidMonthKey(monthKey)) throw new Error(`Invalid month key: ${monthKey}`);
  const year = Number(monthKey.slice(0, 4));
  const month = Number(monthKey.slice(5, 7));
  const fmt = (d: Date) =>
    `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
  const start = new Date(Date.UTC(year, month - 1, startDay));
  const end = new Date(Date.UTC(year, month, startDay - 1));
  return { start: fmt(start), end: fmt(end) };
}
