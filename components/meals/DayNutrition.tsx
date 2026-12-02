// components/meals/DayNutrition.tsx
//
// Realizacja norm dnia: pasek dla każdego składnika, a pod nim lista niedoborów i nadmiarów
// z podpowiedziami produktów (lib/nutrition/sources.ts – wyłącznie składniki, bez przepisów).

import React from "react";
import { NUTRIENTS } from "@/lib/nutrition/nutrients";
import type { DietKey } from "@/lib/nutrition/nutrients";
import type { IntakeStatus, NutrientAssessment } from "@/lib/nutrition/intake";
import { sourcesFor } from "@/lib/nutrition/sources";

interface Props {
  assessments: readonly NutrientAssessment[];
  alerts: readonly NutrientAssessment[];
  diet: DietKey;
  /** Produkty wykluczone z podpowiedzi (profil żywieniowy). */
  exclusions?: readonly string[];
}

/** Kolor paska i opisu – ten sam zestaw, co w pozostałych modułach (danger / warning / success). */
const STATUS_BAR: Record<IntakeStatus, string> = {
  deficit: "bg-danger-solid",
  low: "bg-warning-solid",
  ok: "bg-success-solid",
  high: "bg-warning-solid",
  excess: "bg-danger-solid",
};

const STATUS_LABEL: Record<IntakeStatus, string> = {
  deficit: "niedobór",
  low: "poniżej normy",
  ok: "w normie",
  high: "powyżej normy",
  excess: "przekroczona granica",
};

const round = (value: number) => Math.round(value * 10) / 10;

export default function DayNutrition({ assessments, alerts, diet, exclusions = [] }: Readonly<Props>) {
  const excluded = new Set(exclusions.map((name) => name.trim().toLowerCase()));
  const byKey = new Map(assessments.map((assessment) => [assessment.key, assessment]));

  return (
    <div className="space-y-6">
      <section className="card p-4" aria-labelledby="meals-targets">
        <h2 id="meals-targets" className="section-title mb-3">
          Realizacja norm
        </h2>
        <ul className="space-y-2">
          {NUTRIENTS.map((nutrient) => {
            const assessment = byKey.get(nutrient.key);
            if (!assessment) return null;
            const percent = Math.min(100, Math.round(assessment.share * 100));
            return (
              <li key={nutrient.key}>
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="text-text-secondary">
                    {assessment.label}
                    {assessment.watched && <span className="text-text-muted"> · pilnowany przy tej diecie</span>}
                  </span>
                  <span className="text-text tabular-nums">
                    {round(assessment.intake)} / {assessment.recommended} {assessment.unit} ·{" "}
                    {STATUS_LABEL[assessment.status]}
                  </span>
                </div>
                {/* Pasek rysujemy sami (element <progress> nie przyjmuje koloru statusu w Safari),
                    a wartość dla czytnika ekranu niesie tekst obok – stąd aria-hidden. */}
                <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-surface" aria-hidden="true">
                  <div
                    className={`h-full rounded-full ${STATUS_BAR[assessment.status]}`}
                    style={{ width: `${percent}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card p-4" aria-labelledby="meals-alerts">
        <h2 id="meals-alerts" className="section-title mb-3">
          Niedobory i nadmiary
        </h2>

        {alerts.length === 0 ? (
          <p className="text-sm text-text-secondary">Dzień mieści się w normach. Nic nie wymaga uzupełnienia.</p>
        ) : (
          <ul className="divide-y divide-line">
            {alerts.map((alert) => {
              const hints =
                alert.status === "deficit"
                  ? sourcesFor(alert.key, diet).filter((source) => !excluded.has(source.name.toLowerCase()))
                  : [];
              return (
                <li key={alert.key} className="py-2">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-medium text-text">{alert.label}</span>
                    <span
                      className={`tabular-nums ${alert.status === "excess" || alert.status === "deficit" ? "text-danger" : "text-warning"}`}
                    >
                      {round(alert.intake)} {alert.unit} · {STATUS_LABEL[alert.status]}
                    </span>
                  </div>
                  {alert.status === "excess" && alert.max !== null && (
                    <p className="text-sm text-text-secondary">
                      Górna granica: {alert.max} {alert.unit}. Ogranicz produkty bogate w ten składnik.
                    </p>
                  )}
                  {hints.length > 0 && (
                    <p className="text-sm text-text-secondary">
                      Uzupełnisz:{" "}
                      {hints.map((source, index) => (
                        <span key={source.name}>
                          {index > 0 && ", "}
                          {source.name}{" "}
                          <span className="text-text-muted tabular-nums">
                            ({source.per100g} {alert.unit}/100 g)
                          </span>
                        </span>
                      ))}
                      .
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        <p className="mt-3 text-sm text-text-secondary">
          Podpowiedzi dotyczą osób zdrowych i są orientacyjne. Nie zastępują porady lekarza ani dietetyka.
        </p>
      </section>
    </div>
  );
}
