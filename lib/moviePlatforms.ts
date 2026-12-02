// lib/moviePlatforms.ts
//
// Platformy dostępności filmu trzymamy jako tablicę (`movies.platforms`), a w formularzu wpisuje się je
// po przecinku. Tu jest jedyne miejsce zamiany w obie strony i lista platform do filtrowania.

/** Tekst z formularza → tablica bez duplikatów i pustych elementów; pusta lista = null (brak danych). */
export function parsePlatforms(input: string): string[] | null {
  const names = input
    .split(",")
    .map((name) => name.trim())
    .filter((name) => name.length > 0);
  // Duplikaty rozpoznajemy bez względu na wielkość liter, ale zapisujemy zapis podany przez użytkownika.
  const seen = new Set<string>();
  const unique = names.filter((name) => {
    const key = name.toLocaleLowerCase("pl");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return unique.length > 0 ? unique : null;
}

/** Tablica → tekst do pola formularza i do wyszukiwania. */
export function formatPlatforms(platforms: readonly string[] | null | undefined): string {
  return (platforms ?? []).join(", ");
}

/** Czy pozycja jest dostępna na wskazanej platformie (porównanie bez względu na wielkość liter). */
export function hasPlatform(platforms: readonly string[] | null | undefined, name: string): boolean {
  const needle = name.toLocaleLowerCase("pl");
  return (platforms ?? []).some((platform) => platform.toLocaleLowerCase("pl") === needle);
}

/** Lista platform występujących w kolekcji – opcje filtra, posortowane alfabetycznie. */
export function platformOptions(items: readonly { platforms?: string[] | null }[]): string[] {
  const byKey = new Map<string, string>();
  for (const item of items) {
    for (const platform of item.platforms ?? []) {
      const key = platform.toLocaleLowerCase("pl");
      if (!byKey.has(key)) byKey.set(key, platform);
    }
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b, "pl"));
}
