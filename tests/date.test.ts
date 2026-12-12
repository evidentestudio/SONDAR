import { describe, expect, it } from "vitest";
import { financialMonthKeyForDate, financialMonthWindow } from "@/lib/date";

describe("financialMonthKeyForDate", () => {
  it("com startDay = 1, é idêntico ao mês de calendário", () => {
    expect(financialMonthKeyForDate("2026-12-01", 1)).toBe("2026-12");
    expect(financialMonthKeyForDate("2026-12-31", 1)).toBe("2026-12");
    expect(financialMonthKeyForDate("2026-01-01", 1)).toBe("2026-01");
  });

  it("com startDay = 6, 1/dez cai no mês financeiro de novembro", () => {
    expect(financialMonthKeyForDate("2026-12-01", 6)).toBe("2026-11");
    expect(financialMonthKeyForDate("2026-11-10", 6)).toBe("2026-11");
    expect(financialMonthKeyForDate("2026-11-03", 6)).toBe("2026-10");
    expect(financialMonthKeyForDate("2026-11-06", 6)).toBe("2026-11");
  });

  it("vira o ano corretamente (dezembro -> janeiro)", () => {
    expect(financialMonthKeyForDate("2027-01-02", 6)).toBe("2026-12");
    expect(financialMonthKeyForDate("2027-01-06", 6)).toBe("2027-01");
  });
});

describe("financialMonthWindow", () => {
  it("com startDay = 1, janela = mês de calendário inteiro", () => {
    expect(financialMonthWindow("2026-11", 1)).toEqual({ start: "2026-11-01", end: "2026-11-30" });
  });

  it("com startDay = 6, janela vai de 6 do mês até 5 do mês seguinte", () => {
    expect(financialMonthWindow("2026-11", 6)).toEqual({ start: "2026-11-06", end: "2026-12-05" });
  });

  it("vira o ano na janela (dezembro -> janeiro)", () => {
    expect(financialMonthWindow("2026-12", 6)).toEqual({ start: "2026-12-06", end: "2027-01-05" });
  });
});
