// __tests__/components/DayNews.test.tsx
//
// Plan dnia: trzy najświeższe nagłówki, każdy z innego źródła.

import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import DayNews from "@/components/dashboard/DayNews";
import type { NewsItem } from "@/pages/api/news";

const items: NewsItem[] = [
  {
    sourceId: "ztm-poznan",
    title: "Objazd na Głogowskiej",
    link: "a1",
    published: "2026-12-13T10:00:00Z",
    summary: "",
  },
  { sourceId: "ztm-poznan", title: "Zmiana rozkładu", link: "a2", published: "2026-12-13T09:00:00Z", summary: "" },
  { sourceId: "zdm-poznan", title: "Remont mostu", link: "b1", published: "2026-12-13T08:00:00Z", summary: "" },
  { sourceId: "niw", title: "Nabór NOWEFIO", link: "c1", published: "2026-12-13T07:00:00Z", summary: "" },
];

vi.mock("@/hooks/useNews", () => ({ useNews: () => ({ items, loading: false, error: null }) }));
vi.mock("@/hooks/db/useSettings", () => ({ useSettings: () => ({ settings: { rss_custom: [] } }) }));

describe("DayNews", () => {
  it("pokazuje trzy nagłówki z trzech różnych źródeł", () => {
    render(<DayNews />);
    const links = screen.getAllByRole("link", { name: /Objazd|Zmiana|Remont|Nabór/ });
    expect(links.map((l) => l.textContent)).toEqual(["Objazd na Głogowskiej", "Remont mostu", "Nabór NOWEFIO"]);
  });

  it("podpisuje każdy nagłówek nazwą źródła", () => {
    render(<DayNews />);
    expect(screen.getByText("ZTM Poznań")).toBeInTheDocument();
    expect(screen.getByText("ZDM Poznań")).toBeInTheDocument();
    expect(screen.getByText("NIW CRSO")).toBeInTheDocument();
  });
});
