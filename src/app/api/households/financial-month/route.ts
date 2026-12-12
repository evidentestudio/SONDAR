import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/current";
import { getFinancialMonthStartDay, setFinancialMonthStartDay } from "@/lib/households/service";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const startDay = await getFinancialMonthStartDay(session.householdId);
  return NextResponse.json({ startDay });
}

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const startDay = typeof body?.startDay === "number" ? body.startDay : NaN;

  const result = await setFinancialMonthStartDay(session.householdId, startDay);
  if (result.status === "error") {
    return NextResponse.json({ error: result.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
