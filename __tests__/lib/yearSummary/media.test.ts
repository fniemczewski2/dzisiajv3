// __tests__/lib/yearSummary/media.test.ts

import { describe, it, expect } from "vitest";
import { summarizeMedia, type MovieYearRow } from "@/lib/yearSummary/media";

const movie = (over: Partial<MovieYearRow> = {}): MovieYearRow => ({
  title: "Film",
  genre: "Dramat",
  media_type: "movie",
  watched: true,
  watched_at: "2026-03-05",
  ...over,
});

describe("summarizeMedia", () => {
  it("liczy tylko pozycje oznaczone jako obejrzane", () => {
    const summary = summarizeMedia([movie(), movie({ watched: false })]);
    expect(summary.watched).toBe(1);
    expect(summary.byMonth[2]).toBe(1);
  });

  it("pozycja bez daty obejrzenia nie trafia do roku", () => {
    const summary = summarizeMedia([movie({ watched_at: null })]);
    expect(summary.watched).toBe(0);
  });

  it("rozdziela filmy i seriale", () => {
    const summary = summarizeMedia([movie(), movie({ media_type: "series" })]);
    expect(summary.byType).toEqual([
      { name: "Filmy", count: 1 },
      { name: "Seriale", count: 1 },
    ]);
  });

  it("pozycja bez gatunku trafia do osobnej grupy", () => {
    const summary = summarizeMedia([movie({ genre: null })]);
    expect(summary.byGenre).toEqual([{ name: "Bez gatunku", count: 1 }]);
  });
});
