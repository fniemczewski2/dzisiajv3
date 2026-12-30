// __tests__/components/WidgetShell.test.tsx

import React, { useState } from "react";
import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Droplet } from "lucide-react";
import WidgetShell, { WidgetLayoutContext } from "@/components/widgets/WidgetShell";
import { normalizeExpandedWidgets, type DashboardWidgetId } from "@/config/widgets";

function Harness({ pinned = [] }: Readonly<{ pinned?: DashboardWidgetId[] }>) {
  const [open, setOpen] = useState<ReadonlySet<DashboardWidgetId>>(() => new Set());
  const toggle = (id: DashboardWidgetId) => setOpen((prev) => new Set(prev.has(id) ? [] : [id]));
  return (
    <WidgetLayoutContext.Provider value={{ pinned: new Set(pinned), open, toggle }}>
      <WidgetShell id="water" Icon={Droplet} label="Woda" value="1.2 L">
        <p>Suwak wody</p>
      </WidgetShell>
    </WidgetLayoutContext.Provider>
  );
}

describe("rozwijany znacznik", () => {
  it("po rozwinięciu znika zwinięta wersja, a fokus przechodzi na przycisk zwijania i z powrotem", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: /Woda/ }));
    expect(screen.getByText("Suwak wody")).toBeInTheDocument();
    expect(screen.queryByText("1.2 L")).toBeNull();
    const collapse = screen.getByRole("button", { name: "Zwiń: Woda" });
    expect(collapse).toHaveFocus();

    fireEvent.click(collapse);
    expect(screen.queryByText("Suwak wody")).toBeNull();
    expect(screen.getByRole("button", { name: /Woda/ })).toHaveFocus();
  });

  it("stale rozwinięty nie ma przycisków", () => {
    render(<Harness pinned={["water"]} />);
    expect(screen.getByText("Suwak wody")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("ustawienie pomija znaczniki tylko do odczytu", () => {
    expect(normalizeExpandedWidgets(["spending", "water", "steps", "heart"])).toEqual(["water"]);
  });
});
