// __tests__/lib/dailyBrief.test.ts

import { describe, it, expect } from "vitest";
import {
  appTimeHm,
  billsDue,
  briefChecklist,
  briefVisibility,
  checklistProgress,
  eveningParts,
  eventTimeLabel,
  isChecklistItemOn,
  BRIEF_CHECKLIST_ITEMS,
} from "@/lib/dailyBrief";
import type { RecurringBill, Transaction } from "@/types/finance";

const base = {
  brief_morning_time: "07:00",
  brief_evening_time: "21:00",
  brief_dismissed_morning: null,
  brief_dismissed_evening: null,
};

describe("briefVisibility", () => {
  it("od godziny z ustawień do zamknięcia tego dnia", () => {
    expect(briefVisibility(base, "2026-11-20", "06:59")).toEqual({ morning: false, evening: false });
    expect(briefVisibility(base, "2026-11-20", "07:00")).toEqual({ morning: true, evening: false });
    expect(briefVisibility(base, "2026-11-20", "21:30")).toEqual({ morning: true, evening: true });
    expect(briefVisibility({ ...base, brief_dismissed_morning: "2026-11-20" }, "2026-11-20", "08:00").morning).toBe(
      false
    );
    expect(briefVisibility({ ...base, brief_dismissed_morning: "2026-11-19" }, "2026-11-20", "08:00").morning).toBe(
      true
    );
  });

  it("niepoprawna godzina → domyślna", () => {
    expect(briefVisibility({ ...base, brief_morning_time: "7" }, "2026-11-20", "06:30").morning).toBe(false);
  });
});

describe("eveningParts", () => {
  it("tryby", () => {
    expect(eveningParts("summary")).toEqual({ summary: true, tomorrow: false });
    expect(eveningParts("tomorrow")).toEqual({ summary: false, tomorrow: true });
    expect(eveningParts(undefined)).toEqual({ summary: true, tomorrow: true });
  });
});

describe("appTimeHm", () => {
  it("czas polski niezależnie od strefy urządzenia", () => {
    expect(appTimeHm(new Date("2026-07-01T05:30:00Z"))).toBe("07:30");
    expect(appTimeHm(new Date("2026-12-01T05:30:00Z"))).toBe("06:30");
  });
});

describe("billsDue", () => {
  const bill = (id: string, day: number): RecurringBill => ({
    id,
    user_id: "u",
    profile_id: null,
    name: `R${id}`,
    amount: 10,
    currency: "PLN",
    amount_pln: 10,
    category_id: null,
    start_date: `2026-01-${String(day).padStart(2, "0")}`,
    recurrence: { freq: "monthly", interval: 1 } as RecurringBill["recurrence"],
    active: true,
  });

  it("dziś, zaległe i zapłacone", () => {
    const paid: Transaction = {
      id: "t",
      user_id: "u",
      profile_id: null,
      date: "2026-11-05",
      amount: 10,
      currency: "PLN",
      amount_pln: 10,
      is_income: false,
      description: "",
      category_id: null,
      recurring_bill_id: "3",
      link_status: "manual",
      source: "manual",
      import_key: null,
    };
    const out = billsDue([bill("1", 20), bill("2", 10), bill("3", 5)], [paid], "2026-11-20");
    expect(out.dueToday.map((b) => b.id)).toEqual(["1"]);
    expect(out.overdue.map((b) => b.id)).toEqual(["2"]);
  });
});

describe("briefVisibility – włączniki", () => {
  const base = { brief_morning_time: "07:00", brief_evening_time: "21:00" } as never;

  it("wyłączona karta nie pojawia się mimo godziny", () => {
    const out = briefVisibility({ ...(base as object), brief_morning_enabled: false } as never, "2026-11-22", "08:00");
    expect(out.morning).toBe(false);
    expect(out.evening).toBe(false); // 08:00 < 21:00
  });

  it("brak wartości znaczy włączone (zachowanie sprzed zmiany)", () => {
    expect(briefVisibility(base, "2026-11-22", "08:00").morning).toBe(true);
  });

  it("wieczorna karta wyłączona osobno", () => {
    const out = briefVisibility({ ...(base as object), brief_evening_enabled: false } as never, "2026-11-22", "22:00");
    expect(out.morning).toBe(true);
    expect(out.evening).toBe(false);
  });
});

describe("eventTimeLabel", () => {
  it("wydarzenie z godziną ma godzinę, całodniowe nie", () => {
    expect(eventTimeLabel({ start_time: "2026-12-09T10:30:00+00", end_time: "2026-12-09T11:30:00+00" })).toBe("10:30");
    expect(eventTimeLabel({ start_time: "2026-12-09T00:00:00+00", end_time: "2026-12-09T23:59:00+00" })).toBeNull();
  });
});

describe("briefChecklist", () => {
  const item = (key: string, enabled: boolean, done: boolean) => ({
    key,
    label: key,
    href: `/${key}`,
    enabled,
    done,
  });

  it("pomija wyłączone moduły i stawia nieuzupełnione na początku", () => {
    const items = briefChecklist([item("a", true, true), item("b", false, false), item("c", true, false)]);
    expect(items.map((i) => i.key)).toEqual(["c", "a"]);
    expect(items[0]).not.toHaveProperty("enabled");
  });

  it("checklistProgress liczy uzupełnione", () => {
    expect(checklistProgress(briefChecklist([item("a", true, true), item("c", true, false)]))).toEqual({
      done: 1,
      total: 2,
    });
  });
});

describe("isChecklistItemOn", () => {
  it("bez listy wyłączeń wszystkie pozycje są wymagane", () => {
    expect(isChecklistItemOn("tasks", null)).toBe(true);
    expect(isChecklistItemOn("mail", undefined)).toBe(true);
  });

  it("klucz na liście wyłączeń zdejmuje pozycję", () => {
    expect(isChecklistItemOn("mail", ["mail"])).toBe(false);
    expect(isChecklistItemOn("tasks", ["mail"])).toBe(true);
  });

  it("rejestr pozycji ma unikalne klucze", () => {
    const keys = BRIEF_CHECKLIST_ITEMS.map((i) => i.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
