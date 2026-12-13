// components/dashboard/DayNews.tsx
//
// Trzy ostatnie nagłówki z kanałów RSS wybranych w Ustawieniach, na planie dnia. Lista jest skrócona
// celowo – plan dnia ma pokazywać, co się dzieje, a nie zastępować czytnik; pełna lista jest w module
// Wiadomości. Komponent pobiera dane dopiero, gdy moduł jest włączony, i znika, gdy nie ma czego pokazać.
// Układ (nagłówek z ikoną, linia pod spodem, karty pozycji) jest taki sam jak w sekcjach Zadania
// i Wydarzenia, żeby kolumna planu dnia czytała się jednolicie.

import React from "react";
import Link from "next/link";
import { Newspaper } from "lucide-react";
import { useNews } from "@/hooks/useNews";
import { DAY_NEWS_HEADLINES } from "@/config/limits";
import { SkeletonLine } from "@/components/ui/Skeleton";

const time = (published: string | null): string =>
  published ? new Date(published).toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" }) : "";

function Header() {
  return (
    <div className="mb-6 flex flex-nowrap items-center justify-between border-b border-line pb-4">
      <h2 id="day-news-heading" className="section-title flex items-center gap-2">
        <Newspaper className="h-5 w-5 text-primary" aria-hidden="true" />
        Wiadomości
      </h2>
      <Link href="/news" className="text-sm font-medium text-primary hover:underline">
        Wszystkie
      </Link>
    </div>
  );
}

export default function DayNews() {
  const { items, loading, error } = useNews();
  const headlines = items.slice(0, DAY_NEWS_HEADLINES);

  if (loading && headlines.length === 0) {
    return (
      <section aria-labelledby="day-news-heading">
        <Header />
        <div className="card p-4">
          <SkeletonLine className="h-3 w-full" />
          <SkeletonLine className="mt-2 h-3 w-5/6" />
        </div>
      </section>
    );
  }
  // Błąd kanału nie jest treścią planu dnia – pełny komunikat pokazuje moduł Wiadomości.
  if (error || headlines.length === 0) return null;

  return (
    <section aria-labelledby="day-news-heading">
      <Header />
      <ul className="space-y-3">
        {headlines.map((item) => (
          <li key={item.link} className="card p-4">
            <a
              href={item.link}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium wrap-anywhere text-text hover:underline"
            >
              {item.title}
            </a>
            <p className="mt-1 text-xs text-text-secondary tabular-nums">{time(item.published)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
