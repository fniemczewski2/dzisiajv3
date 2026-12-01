// pages/meals.tsx
//
// Moduł „Posiłki”, etap pierwszy: profil żywieniowy i wyliczone z niego normy dzienne.
// Dziennik posiłków i wyszukiwarka produktów dojdą w kolejnym kroku; do czasu dodania ekranu zgody
// moduł nie zbiera nic poza profilem, który użytkownik wpisuje sam.

import { useId, useState } from "react";
import Seo from "@/components/ui/SEO";
import { SkeletonList } from "@/components/ui/Skeleton";
import { FormButtons } from "@/components/ui/CommonButtons";
import { useDietProfile, type DietProfile } from "@/hooks/db/useDietProfile";
import { DIETS, NUTRIENTS, dailyTargets, type Activity, type DietKey, type Sex } from "@/lib/nutrition/nutrients";

const ACTIVITY_LABELS: Record<Activity, string> = {
  low: "Niska (praca siedząca)",
  moderate: "Umiarkowana",
  high: "Wysoka (trening prawie codziennie)",
};

const EMPTY: DietProfile = {
  sex: "female",
  age: 30,
  weightKg: 70,
  heightCm: 170,
  activity: "moderate",
  diet: "standard",
  exclusions: [],
};

export default function MealsPage() {
  const id = useId();
  const { profile, loading, saving, saveProfile, deleteProfile } = useDietProfile();
  const [draft, setDraft] = useState<DietProfile | null>(null);

  const editing = draft ?? (profile ? null : EMPTY);
  const targets = profile ? dailyTargets(profile) : null;

  const set = <K extends keyof DietProfile>(key: K, value: DietProfile[K]) =>
    setDraft((previous) => ({ ...(previous ?? profile ?? EMPTY), [key]: value }));

  const submit = async () => {
    if (!editing) return;
    if (await saveProfile(editing)) setDraft(null);
  };

  return (
    <>
      <Seo title="Posiłki" description="Profil żywieniowy i dzienne normy składników odżywczych." />
      <div className="mt-2 mb-6 flex items-center justify-between">
        <h1 className="page-title">Posiłki</h1>
      </div>

      {loading && <SkeletonList count={3} />}

      {!loading && editing && (
        <section className="card mb-6 space-y-3 p-4" aria-labelledby={`${id}-form`}>
          <h2 id={`${id}-form`} className="section-title">
            Profil żywieniowy
          </h2>
          <p className="text-sm text-text-secondary">
            Służy wyłącznie do wyliczenia zapotrzebowania. Zapisujemy go w postaci zaszyfrowanej.
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor={`${id}-sex`} className="form-label">
                Płeć:
              </label>
              <select
                id={`${id}-sex`}
                className="input-field"
                value={editing.sex}
                onChange={(e) => set("sex", e.target.value as Sex)}
              >
                <option value="female">Kobieta</option>
                <option value="male">Mężczyzna</option>
              </select>
            </div>
            <div>
              <label htmlFor={`${id}-age`} className="form-label">
                Wiek:
              </label>
              <input
                id={`${id}-age`}
                type="number"
                min={13}
                max={120}
                className="input-field"
                value={editing.age}
                onChange={(e) => set("age", Number(e.target.value))}
              />
            </div>
            <div>
              <label htmlFor={`${id}-weight`} className="form-label">
                Masa ciała (kg):
              </label>
              <input
                id={`${id}-weight`}
                type="number"
                min={25}
                max={350}
                className="input-field"
                value={editing.weightKg}
                onChange={(e) => set("weightKg", Number(e.target.value))}
              />
            </div>
            <div>
              <label htmlFor={`${id}-height`} className="form-label">
                Wzrost (cm):
              </label>
              <input
                id={`${id}-height`}
                type="number"
                min={100}
                max={250}
                className="input-field"
                value={editing.heightCm}
                onChange={(e) => set("heightCm", Number(e.target.value))}
              />
            </div>
            <div>
              <label htmlFor={`${id}-activity`} className="form-label">
                Aktywność:
              </label>
              <select
                id={`${id}-activity`}
                className="input-field"
                value={editing.activity}
                onChange={(e) => set("activity", e.target.value as Activity)}
              >
                {Object.entries(ACTIVITY_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={`${id}-diet`} className="form-label">
                Dieta:
              </label>
              <select
                id={`${id}-diet`}
                className="input-field"
                value={editing.diet}
                onChange={(e) => set("diet", e.target.value as DietKey)}
              >
                {Object.entries(DIETS).map(([value, rules]) => (
                  <option key={value} value={value}>
                    {rules.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <FormButtons onClickClose={() => setDraft(null)} onClickSave={() => void submit()} loading={saving} />
        </section>
      )}

      {!loading && profile && targets && !draft && (
        <section className="card p-4" aria-labelledby={`${id}-targets`}>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 id={`${id}-targets`} className="section-title">
              Normy dzienne · {DIETS[profile.diet].label}
            </h2>
            <div className="flex gap-2">
              <button type="button" className="btn-secondary" onClick={() => setDraft(profile)}>
                Zmień profil
              </button>
              <button type="button" className="btn-secondary" onClick={() => void deleteProfile()} disabled={saving}>
                Usuń profil
              </button>
            </div>
          </div>

          <dl className="divide-y divide-line">
            {NUTRIENTS.map((nutrient) => {
              const target = targets[nutrient.key];
              return (
                <div key={nutrient.key} className="grid grid-cols-[1fr_auto] gap-2 py-1.5 text-sm">
                  <dt className="text-text-secondary">{nutrient.label}</dt>
                  <dd className="text-text tabular-nums">
                    {target.recommended} {nutrient.unit}
                    {target.max !== null && (
                      <span className="text-text-muted">
                        {" "}
                        (maks. {target.max} {nutrient.unit})
                      </span>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>

          <p className="mt-3 text-sm text-text-secondary">
            Normy dotyczą osób zdrowych i są orientacyjne. Nie zastępują porady lekarza ani dietetyka.
          </p>
        </section>
      )}
    </>
  );
}
