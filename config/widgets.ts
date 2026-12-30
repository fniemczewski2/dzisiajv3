// config/widgets.ts
//
// Znaczniki planu dnia (woda, nawyki, wydatki, kroki, tętno, nastrój): domyślnie zwinięte do ikony z wartością;
// ustawienie `expanded_widgets` wskazuje te, które mają być stale rozwinięte.

export const DASHBOARD_WIDGETS = [
  { id: "habits", label: "Nawyki" },
  { id: "water", label: "Woda" },
  { id: "spending", label: "Wydatki" },
  { id: "steps", label: "Kroki" },
  { id: "heart", label: "Tętno" },
  { id: "mood", label: "Nastrój" },
] as const;

export type DashboardWidgetId = (typeof DASHBOARD_WIDGETS)[number]["id"];

export function normalizeExpandedWidgets(value: unknown): DashboardWidgetId[] {
  if (!Array.isArray(value)) return [];
  return DASHBOARD_WIDGETS.map((w) => w.id).filter((id) => value.includes(id));
}
