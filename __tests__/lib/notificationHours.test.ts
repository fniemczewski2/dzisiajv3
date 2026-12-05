// __tests__/lib/notificationHours.test.ts
//
// Godziny powiadomień wybrane przez użytkownika: tylko pełne godziny 0–23, bez powtórzeń,
// najwyżej MAX_NOTIF_HOURS. Od tej listy zależy, czy cron (raz na godzinę) coś wyśle.

import { describe, it, expect } from "vitest";
import { normalizeHours, settingsFromRow } from "@/lib/settings";
import { MAX_NOTIF_HOURS } from "@/config/constants";

describe("normalizeHours", () => {
  it("porządkuje rosnąco i usuwa powtórzenia", () => {
    expect(normalizeHours([18, 10, 10, 14], [])).toEqual([10, 14, 18]);
  });

  it("odrzuca wartości spoza doby i niecałkowite", () => {
    expect(normalizeHours([-1, 24, 8.5, 9], [])).toEqual([9]);
  });

  it("przycina do limitu", () => {
    expect(normalizeHours([1, 2, 3, 4, 5, 6, 7], [])).toHaveLength(MAX_NOTIF_HOURS);
  });

  it("brak listy zostawia wartość domyślną", () => {
    expect(normalizeHours(null, [10, 14, 18])).toEqual([10, 14, 18]);
  });
});

describe("settingsFromRow", () => {
  it("normalizuje godziny z bazy", () => {
    const settings = settingsFromRow({ notif_water_hours: [18, 7, 7], notif_steps_hours: ["20"] });
    expect(settings.notif_water_hours).toEqual([7, 18]);
    expect(settings.notif_steps_hours).toEqual([20]);
  });

  it("bez zapisanych godzin bierze domyślne", () => {
    const settings = settingsFromRow({});
    expect(settings.notif_water_hours).toEqual([10, 14, 18]);
    expect(settings.notif_spending_hours).toEqual([21]);
  });
});
