// __tests__/lib/daySchemas.test.ts

import { describe, expect, it } from "vitest";
import { sortSchemas } from "@/lib/daySchemas";

const schema = (name: string, days: number[], is_default = false) => ({ name, days, is_default, entries: [] });

describe("sortSchemas", () => {
  it("stawia domyślne na górze, a w grupach sortuje od poniedziałku do niedzieli", () => {
    const input = [
      schema("niedziela", [6]),
      schema("bez dni", []),
      schema("domyślny piątek", [4], true),
      schema("poniedziałek", [0]),
      schema("domyślny wtorek", [3, 1], true),
    ];
    expect(sortSchemas(input).map((s) => s.name)).toEqual([
      "domyślny wtorek",
      "domyślny piątek",
      "poniedziałek",
      "niedziela",
      "bez dni",
    ]);
    expect(input[0].name).toBe("niedziela");
  });
});
