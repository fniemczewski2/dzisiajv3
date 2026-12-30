// config/widgets.ts
//
// Rozwijane znaczniki planu dnia (nawyki, woda, nastrój): domyślnie zwinięte do ikony z wartością; ustawienie
// `expanded_widgets` wskazuje te, które mają być stale rozwinięte. Wydatki, kroki i tętno są tylko do odczytu,
// więc się nie rozwijają i nie ma ich na tej liście.

export const DASHBOARD_WIDGETS = [
  { id: "habits", label: "Nawyki" },
  { id: "water", label: "Woda" },
  { id: "mood", label: "Nastrój" },
] as const;

export type DashboardWidgetId = (typeof DASHBOARD_WIDGETS)[number]["id"];

export function normalizeExpandedWidgets(value: unknown): DashboardWidgetId[] {
  if (!Array.isArray(value)) return [];
  return DASHBOARD_WIDGETS.map((w) => w.id).filter((id) => value.includes(id));
}
