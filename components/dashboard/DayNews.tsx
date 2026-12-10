// components/dashboard/DayNews.tsx
//
// Trzy ostatnie nagłówki z kanałów RSS wybranych w Ustawieniach, na planie dnia. Lista jest skrócona
// celowo – plan dnia ma pokazywać, co się dzieje, a nie zastępować czytnik; pełna lista jest w module
// Wiadomości. Komponent pobiera dane dopiero, gdy moduł jest włączony, i znika, gdy nie ma czego pokazać.

import React from "react";
import Link from "next/link";
import { Newspaper } from "lucide-react";
import { useNews } from "@/hooks/useNews";
import { DAY_NEWS_HEADLINES } from "@/config/limits";
import { SkeletonLine } from "@/components/ui/Skeleton";

const time = (published: string | null): string =>
  published ? new Date(published).toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" }) : "";

export default function DayNews() {
  const { items, loading, error } = useNews();
  const headlines = items.slice(0, DAY_NEWS_HEADLINES);

  if (loading && headlines.length === 0) {
    return (
      <section className="card p-4">
        <SkeletonLine className="h-4 w-32" />
        <SkeletonLine className="mt-3 h-3 w-full" />
        <SkeletonLine className="mt-2 h-3 w-5/6" />
      </section>
    );
  }
  // Błąd kanału nie jest treścią planu dnia – pełny komunikat pokazuje moduł Wiadomości.
  if (error || headlines.length === 0) return null;

  return (
    <section className="card p-4" aria-labelledby="day-news-heading">
      <h2 id="day-news-heading" className="mb-2 flex items-center gap-2 text-sm font-semibold text-text">
        <Newspaper className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        Wiadomości
        <Link href="/news" className="ml-auto text-xs font-normal text-primary hover:underline">
          Wszystkie
        </Link>
      </h2>
      <ul className="space-y-1.5">
        {headlines.map((item) => (
          <li key={item.link} className="flex gap-2 text-sm">
            <span className="w-11 shrink-0 text-text-secondary tabular-nums">{time(item.published)}</span>
            <a
              href={item.link}
              target="_blank"
              rel="noopener noreferrer"
              className="min-w-0 wrap-anywhere text-text hover:underline"
            >
              {item.title}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
