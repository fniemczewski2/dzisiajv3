// pages/meals.tsx
//
// Moduł „Posiłki”: zgoda, profil żywieniowy, dziennik dnia i realizacja norm.
//
// Kolejność ekranów wynika z RODO: dane o żywieniu to dane szczególnej kategorii (art. 9), więc bez
// wyraźnej zgody nie pokazujemy formularza profilu ani dziennika i nic nie zapisujemy. Profil trzymamy
// zaszyfrowany (API /api/nutrition/profile), dziennik jawnie, ale pod RLS i z retencją 24 miesięcy.

import { useId, useMemo, useState } from "react";
import Seo from "@/components/ui/SEO";
import Link from "next/link";
import { SkeletonList } from "@/components/ui/Skeleton";
import { AddButton, DeleteButton, EditButton, FormButtons } from "@/components/ui/CommonButtons";
import HealthDateNav from "@/components/health/HealthDateNav";
import MealCard from "@/components/meals/MealCard";
import DayNutrition from "@/components/meals/DayNutrition";
import { useToast } from "@/providers/ToastProvider";
import { useDietProfile, type DietProfile } from "@/hooks/db/useDietProfile";
import { useFoodProducts } from "@/hooks/db/useFoodProducts";
import { useMeals } from "@/hooks/db/useMeals";
import { useRecipes } from "@/hooks/db/useRecipes";
import { recipeNutrition } from "@/lib/nutrition/recipeNutrition";
import { DIETS, NUTRIENTS, dailyTargets, type Activity, type DietKey, type Sex } from "@/lib/nutrition/nutrients";
import { getAppDate } from "@/lib/dateUtils";
import { assessIntake, intakeAlerts, sumIntake, type IntakeItem } from "@/lib/nutrition/intake";
import { MEAL_SLOTS, MEAL_SLOT_LABELS, type MealSlot } from "@/types/meals";

const ACTIVITY_LABELS: Record<Activity, string> = {
  low: "Mała – praca siedząca, bez ruchu w czasie wolnym (PAL 1,4)",
  moderate: "Umiarkowana – praca siedząca i 30–60 min ruchu dziennie (PAL 1,6)",
  high: "Duża – praca fizyczna albo regularny trening (PAL 1,8)",
  veryHigh: "Bardzo duża – ciężka praca fizyczna albo sport wyczynowy (PAL 2,0)",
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
  const { toast } = useToast();
  const { profile, hasConsent, loading, saving, saveProfile, deleteProfile } = useDietProfile();

  const today = getAppDate();
  const [date, setDate] = useState(today);
  const [consent, setConsent] = useState(false);
  const [draft, setDraft] = useState<DietProfile | null>(null);
  const [slot, setSlot] = useState<MealSlot>("breakfast");

  const products = useFoodProducts();
  const day = useMeals(date);
  const { recipes } = useRecipes();

  /** Wartości przepisów na 100 g gotowej potrawy – liczone raz dla dnia. */
  const recipeNutrients = useMemo(() => {
    const map = new Map<string, ReturnType<typeof recipeNutrition>>();
    for (const recipe of recipes) map.set(recipe.id, recipeNutrition(recipe, products.products));
    return map;
  }, [recipes, products.products]);

  const recipeKcal = useMemo(() => {
    const map = new Map<string, number>();
    for (const [id, nutrition] of recipeNutrients) {
      if (typeof nutrition?.per100g.kcal === "number") map.set(id, nutrition.per100g.kcal);
    }
    return map;
  }, [recipeNutrients]);

  const editing = draft ?? (profile ? null : EMPTY);
  const targets = profile ? dailyTargets(profile) : null;

  /** Spożycie dnia: pozycje × wartości produktu na 100 g. Brak produktu = pozycja bez wartości. */
  const intake = useMemo<IntakeItem[]>(
    () =>
      day.items.flatMap<IntakeItem>((item) => {
        // Porcja przepisu liczy się tak samo jak produkt – po wartościach na 100 g gotowej potrawy.
        if (item.recipe_id) {
          const nutrition = recipeNutrients.get(item.recipe_id);
          return nutrition ? [{ amountG: item.amount_g, product: nutrition.per100g }] : [];
        }
        const product = item.product_id ? products.byId.get(item.product_id) : undefined;
        return product ? [{ amountG: item.amount_g, product }] : [];
      }),
    [day.items, products.byId, recipeNutrients]
  );

  const assessments = useMemo(
    () => (profile && targets ? assessIntake(sumIntake(intake), profile, targets) : []),
    [intake, profile, targets]
  );
  const alerts = useMemo(() => intakeAlerts(assessments), [assessments]);

  const set = <K extends keyof DietProfile>(key: K, value: DietProfile[K]) =>
    setDraft((previous) => ({ ...(previous ?? profile ?? EMPTY), [key]: value }));

  const submit = async () => {
    if (!editing) return;
    if (await saveProfile(editing)) setDraft(null);
  };

  const removeProfile = async () => {
    const ok = await toast.confirm("Usunąć profil żywieniowy i cofnąć zgodę?", { confirmLabel: "Usuń" });
    if (!ok) return;
    await deleteProfile();
    setConsent(false);
  };

  return (
    <>
      <Seo title="Posiłki" description="Dziennik posiłków, dzienne normy składników i niedobory diety." />
      <div className="mt-2 mb-6 flex items-center justify-between">
        <h1 className="page-title">Posiłki</h1>
      </div>

      {loading && <SkeletonList count={3} />}

      {!loading && !hasConsent && (
        <section className="card mb-6 space-y-3 p-4" aria-labelledby={`${id}-consent`}>
          <h2 id={`${id}-consent`} className="section-title">
            Zgoda na przetwarzanie danych o żywieniu
          </h2>
          <p className="text-sm text-text-secondary">
            Dane o diecie i posiłkach należą do szczególnej kategorii danych (art. 9 RODO). Aplikacja wylicza z nich
            zapotrzebowanie i pokazuje niedobory – nie udostępnia ich nikomu i nie profiluje zdrowia. Profil zapisujemy
            zaszyfrowany, dziennik posiłków usuwamy po 24 miesiącach. Zgodę możesz cofnąć w każdej chwili przyciskiem
            „Usuń profil”; cofnięcie kasuje dane.
          </p>
          <label className="flex items-start gap-2 text-sm text-text">
            <input
              type="checkbox"
              className="mt-1"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              aria-describedby={`${id}-consent-note`}
            />
            <span>
              Wyrażam zgodę na przetwarzanie moich danych o żywieniu w celu wyliczania norm i podpowiedzi. Zapoznałem
              się z <Link href="/privacy">polityką prywatności</Link>.
            </span>
          </label>
          <p id={`${id}-consent-note`} className="text-sm text-text-muted">
            Bez zgody moduł nie zapisuje żadnych danych.
          </p>
        </section>
      )}

      {!loading && (hasConsent || consent) && editing && (
        <section className="card mb-6 space-y-3 p-4" aria-labelledby={`${id}-form`}>
          <h2 id={`${id}-form`} className="section-title">
            Profil żywieniowy
          </h2>
          <p className="text-sm text-text-secondary">Zapisywany w postaci zaszyfrowanej.</p>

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

          <FormButtons
            onClickClose={() => setDraft(null)}
            onClickSave={() => void submit()}
            loading={saving}
            disabled={!hasConsent && !consent}
          />
        </section>
      )}

      {!loading && hasConsent && profile && targets && !draft && (
        <div className="space-y-6">
          <section className="card p-4" aria-labelledby={`${id}-targets`}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 id={`${id}-targets`} className="section-title">
                Normy dzienne · {DIETS[profile.diet].label}
              </h2>
              <div className="flex gap-2">
                <EditButton small onClick={() => setDraft(profile)} ariaLabel="Zmień profil żywieniowy" />
                <DeleteButton
                  small
                  disabled={saving}
                  onClick={() => void removeProfile()}
                  ariaLabel="Usuń profil żywieniowy"
                />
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
          </section>

          <HealthDateNav date={date} today={today} onChange={setDate} />

          <section className="card flex flex-col gap-2 p-4 sm:flex-row sm:items-end" aria-labelledby={`${id}-add`}>
            <div className="flex-1">
              <h2 id={`${id}-add`} className="section-title mb-1">
                Dodaj posiłek
              </h2>
              <label htmlFor={`${id}-slot`} className="form-label">
                Pora:
              </label>
              <select
                id={`${id}-slot`}
                className="input-field"
                value={slot}
                onChange={(e) => setSlot(e.target.value as MealSlot)}
              >
                {MEAL_SLOTS.map((value) => (
                  <option key={value} value={value}>
                    {MEAL_SLOT_LABELS[value]}
                  </option>
                ))}
              </select>
            </div>
            <AddButton onClick={() => void day.addMeal(slot)} ariaLabel={`Dodaj posiłek: ${MEAL_SLOT_LABELS[slot]}`} />
          </section>

          {day.fetching && day.meals.length === 0 && <SkeletonList count={2} />}

          {!day.fetching && day.meals.length === 0 && (
            <p className="text-sm text-text-secondary">Brak posiłków tego dnia.</p>
          )}

          {day.meals.map((meal) => (
            <MealCard
              key={meal.id}
              meal={meal}
              products={products.products}
              recipes={recipes}
              byId={products.byId}
              recipeKcal={recipeKcal}
              searching={products.searching}
              loading={products.loading}
              onSearchExternal={products.searchExternal}
              onSaveCandidate={products.saveCandidate}
              onCreateProduct={products.addProduct}
              onAddItem={(product, amountG) =>
                void day.addItem({
                  meal_id: meal.id,
                  product_id: product.id,
                  product_name: product.name,
                  amount_g: amountG,
                })
              }
              onAddRecipe={(recipe, amountG) =>
                void day.addItem({
                  meal_id: meal.id,
                  product_id: null,
                  recipe_id: recipe.id,
                  product_name: recipe.name,
                  amount_g: amountG,
                })
              }
              onChangeAmount={(itemId, amountG) => void day.setItemAmount(itemId, amountG)}
              onDeleteItem={(itemId) => void day.deleteItem(itemId)}
              onDeleteMeal={() => void day.deleteMeal(meal.id)}
            />
          ))}

          <DayNutrition assessments={assessments} alerts={alerts} diet={profile.diet} exclusions={profile.exclusions} />
        </div>
      )}
    </>
  );
}
