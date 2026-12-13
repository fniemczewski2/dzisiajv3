// components/year/ModulesYearSection.tsx
//
// Pozostałe moduły w jednym zestawieniu: ile wpisów powstało w danym roku. Moduły z własną sekcją
// (zadania, finanse, pociągi, pisma, kalendarz, zdrowie, filmy, postępy) tu się nie powtarzają.

import React from "react";
import Link from "next/link";
import { LayoutGrid } from "lucide-react";
import type { YearCount } from "@/hooks/db/useYearCounts";

const count = (value: number) => value.toLocaleString("pl-PL");

export default function ModulesYearSection({ year, counts }: Readonly<{ year: number; counts: YearCount[] }>) {
  const filled = counts.filter((row) => row.count > 0);
  if (filled.length === 0) return null;

  return (
    <section className="space-y-4">
      <h2 className="section-title flex items-center gap-2">
        <LayoutGrid className="h-5 w-5 text-primary" aria-hidden="true" />
        Pozostałe moduły {year}
      </h2>

      <div className="card p-4">
        <table className="w-full text-sm">
          <caption className="sr-only">Liczba wpisów w pozostałych modułach w {year} roku</caption>
          <thead>
            <tr className="border-b border-line text-left text-xs text-text-secondary">
              <th scope="col" className="py-1 font-bold">
                Moduł
              </th>
              <th scope="col" className="py-1 text-right font-bold">
                Wpisy
              </th>
            </tr>
          </thead>
          <tbody>
            {filled.map(({ source, count: value }) => (
              <tr key={source.key} className="border-b border-line last:border-b-0">
                <th scope="row" className="py-1.5 text-left font-normal">
                  <Link href={source.href} className="text-text hover:underline">
                    {source.label}
                  </Link>
                  {source.note && <span className="ml-2 text-xs text-text-secondary">{source.note}</span>}
                </th>
                <td className="py-1.5 text-right font-semibold text-text tabular-nums">{count(value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
