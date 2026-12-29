// __tests__/lib/mentionSuggest.test.ts

import { describe, it, expect } from "vitest";
import { findMentions, toObsidianLinks } from "@/lib/mentions";
import { mentionToken } from "@/lib/mentionTargets";
import { applySuggestion, findTrigger } from "@/lib/mentionTrigger";

describe("findTrigger", () => {
  it.each([
    ["@", "person", ""],
    ["Zadzwoń do @An", "person", "An"],
    ["!Kup", "task", "Kup"],
    ["opłać $Pr", "bill", "Pr"],
    ["przed #Zarz", "event", "Zarz"],
  ])("%s", (text, kind, query) => {
    expect(findTrigger(text, text.length)).toMatchObject({ kind, query });
  });

  it.each(["jan@x", "Uwaga!", "# Nagłówek", "koszt $100", "tekst"])("nie podpowiada: %s", (text) => {
    expect(findTrigger(text, text.length)).toBeNull();
  });

  it("wstawia token i spację, kursor za nimi", () => {
    const text = "do @An w piątek";
    const trigger = findTrigger(text, 6)!;
    expect(applySuggestion(text, trigger, 6, "Anna_Nowak")).toEqual({ value: "do @Anna_Nowak w piątek", caret: 15 });
  });
});

describe("#Wydarzenie", () => {
  it("jest powiązaniem w aplikacji, a w Obsidianie zostaje tagiem", () => {
    expect(findMentions("#Walne_zebranie")[0]).toMatchObject({ kind: "event", name: "Walne zebranie" });
    expect(toObsidianLinks("#fundacja")).toEqual({ text: "#fundacja", links: [], tags: [] });
  });

  it("token kończy się przed znakiem spoza nazwy", () => {
    expect(mentionToken("Kupić bilety (2)")).toBe("Kupić_bilety");
    expect(mentionToken("2026 plan")).toBeNull();
  });
});
