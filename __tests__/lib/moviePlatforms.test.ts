// __tests__/lib/moviePlatforms.test.ts
//
// Zamiana tekstu z formularza na tablicę `movies.platforms` i z powrotem. Pusta lista musi dawać null:
// pusta tablica w bazie wyglądałaby jak „sprawdzone, brak platform”, a null oznacza brak danych.

import { describe, it, expect } from "vitest";
import { formatPlatforms, hasPlatform, parsePlatforms, platformOptions } from "@/lib/moviePlatforms";

describe("parsePlatforms", () => {
  it("rozbija po przecinku i przycina spacje", () => {
    expect(parsePlatforms("Netflix,  HBO Max ,Cinobo")).toEqual(["Netflix", "HBO Max", "Cinobo"]);
  });

  it("pomija duplikaty bez względu na wielkość liter, zachowując pierwszy zapis", () => {
    expect(parsePlatforms("Netflix, netflix, NETFLIX")).toEqual(["Netflix"]);
  });

  it("pusty wpis i same przecinki dają null", () => {
    expect(parsePlatforms("   ")).toBeNull();
    expect(parsePlatforms(", ,")).toBeNull();
  });
});

describe("formatPlatforms", () => {
  it("skleja listę przecinkami, null daje pusty tekst", () => {
    expect(formatPlatforms(["Netflix", "Max"])).toBe("Netflix, Max");
    expect(formatPlatforms(null)).toBe("");
  });
});

describe("hasPlatform", () => {
  it("porównuje całe nazwy, nie fragmenty", () => {
    expect(hasPlatform(["HBO Max"], "hbo max")).toBe(true);
    // Przed rozbiciem na tablicę filtr po „Max” łapał też „HBO Max”.
    expect(hasPlatform(["HBO Max"], "Max")).toBe(false);
    expect(hasPlatform(null, "Netflix")).toBe(false);
  });
});

describe("platformOptions", () => {
  it("zwraca unikalne platformy kolekcji w kolejności alfabetycznej", () => {
    const options = platformOptions([
      { platforms: ["Netflix", "Cinobo"] },
      { platforms: ["netflix"] },
      { platforms: null },
      {},
    ]);
    expect(options).toEqual(["Cinobo", "Netflix"]);
  });
});
