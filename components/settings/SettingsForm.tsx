// components/settings/SettingsForm.tsx
//
// Sekcje ustawień z formularzem; podstrona pokazuje jedną (prop `section`). Każda ma własną kopię
// roboczą i własny przycisk „Zapisz” – zapisuje tylko swoje pola.

import { BILL_SORT_OPTIONS, DEFAULT_BILL_SORT, resolveBillSort } from "@/lib/billSort";
import { DASHBOARD_WIDGETS } from "@/config/widgets";
import { useMoodConsent } from "@/hooks/useMoodConsent";
import { CATEGORY_PALETTE, isPaletteColor } from "@/lib/categoryColors";
import { DEFAULT_MOODS } from "@/config/defaults";
import React, { useState } from "react";
import ThemeToggle from "./ThemeButton";
import { ShieldOff } from "lucide-react";
import { DeleteButton, SecondaryFullButton, ToggleSwitch } from "../ui/CommonButtons";
import { MoodOption } from "@/types/moods";
import { Settings, type BriefEveningMode, type DashboardLayout } from "@/types/settings";
import SettingsSection, { type SetField } from "./SettingsSection";
import { BRIEF_CHECKLIST_ITEMS, isChecklistItemOn } from "@/lib/dailyBrief";
import TaskCategoriesEditor from "@/components/settings/TaskCategoriesEditor";
import CategoryColorPicker from "@/components/settings/CategoryColorPicker";
import HabitsEditor from "@/components/settings/HabitsEditor";
import ModulesEditor from "@/components/settings/ModulesEditor";
import TrustedUsersField from "@/components/settings/TrustedUsersField";
import { MAX_MOODS } from "@/config/limits";
import FinanceSettings from "@/components/settings/FinanceSettings";
import { resolveHabits } from "@/lib/habits";
import { applyTaskCategoryRenames } from "@/hooks/useTaskCategories";
import { useAuth } from "@/providers/AuthProvider";
import { useToast } from "@/providers/ToastProvider";
import AddItemInput from "./AddItemInput";
import EnergyProfilesEditor from "./EnergyProfilesEditor";
import { normalizeEnergyProfiles } from "@/lib/energy";

interface SettingsFormProps {
  /** Identyfikator podstrony (config/settingsSections.ts). */
  section: string;
  settings: Settings;
  defaults: Settings;
  /** Zapis wybranych pól; true = zapisano. */
  onSavePartial: (patch: Partial<Settings>) => Promise<boolean>;
}

function Switch({
  id,
  label,
  checked,
  onChange,
}: Readonly<{ id: string; label: string; checked: boolean; onChange: (v: boolean) => void }>) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3">
      <label htmlFor={id} className="cursor-pointer text-sm font-medium text-text select-none">
        {label}
      </label>
      <ToggleSwitch id={id} label={label} checked={checked} onChange={onChange} />
    </div>
  );
}

function SortSelect({
  id,
  label,
  value,
  options,
  onChange,
}: Readonly<{
  id: string;
  label: string;
  value: string;
  options: Array<[string, string]>;
  onChange: (v: string) => void;
}>) {
  return (
    <div>
      <label htmlFor={id} className="form-label">
        {label}
      </label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="input-field">
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </div>
  );
}

function MoodsEditor({ value, onChange }: Readonly<{ value: MoodOption[]; onChange: (next: MoodOption[]) => void }>) {
  const patch = (index: number, change: Partial<MoodOption>) =>
    onChange(value.map((m, i) => (i === index ? { ...m, ...change } : m)));
  return (
    <fieldset className="min-w-0 rounded-xl border border-line p-4">
      <legend className="px-1 text-sm font-semibold text-text">Nastroje</legend>
      {value.map((opt, index) => (
        <div key={opt.id} className="mb-3 flex flex-col items-center gap-2 sm:flex-row">
          <div className="flex w-full justify-between gap-2 sm:flex-1">
            <input
              type="text"
              aria-label={`Nazwa nastroju ${index + 1}`}
              value={opt.label}
              onChange={(e) => patch(index, { label: e.target.value })}
              className="input-field flex-1"
              placeholder="Nazwa nastroju..."
            />
            <CategoryColorPicker
              categoryName={opt.label}
              subject="nastroju"
              allowNone={false}
              value={isPaletteColor(opt.color) ? opt.color : null}
              onChange={(color) => patch(index, { color: color ?? DEFAULT_MOODS[0].color })}
            />
            <DeleteButton
              small
              ariaLabel={`Usuń nastrój ${opt.label}`}
              onClick={() => onChange(value.filter((m) => m.id !== opt.id))}
            />
          </div>
        </div>
      ))}
      <AddItemInput
        count={value.length}
        max={MAX_MOODS}
        label="Nowy nastrój"
        addLabel="Dodaj nastrój"
        placeholder="Nowy nastrój, np. Spokojny"
        limitMessage={`Osiągnięto limit ${MAX_MOODS} nastrojów. Usuń któryś, aby dodać nowy.`}
        onAdd={(label) => onChange([...value, { id: crypto.randomUUID(), label, color: CATEGORY_PALETTE[0].value }])}
      />
    </fieldset>
  );
}

/** Stan zgody na moduł nastroju i jej cofnięcie (usuwa wpisy). */
function MoodConsentControl() {
  const { hasConsent, consentAt, consentVersion, revoke } = useMoodConsent();
  if (!hasConsent) return null;
  const since = consentAt ? new Date(consentAt).toLocaleDateString("pl-PL") : null;
  return (
    <div className="space-y-2">
      <p className="text-sm text-text-secondary">
        Zgoda na zapis nastroju{since ? ` od ${since}` : ""} (wersja treści: {consentVersion}).
      </p>
      <SecondaryFullButton Icon={ShieldOff} variant="danger" onClick={() => void revoke()}>
        Cofnij zgodę i usuń wpisy
      </SecondaryFullButton>
    </div>
  );
}

export default function SettingsForm({ section, settings, defaults, onSavePartial }: Readonly<SettingsFormProps>) {
  const { user, supabase } = useAuth();
  const { toast } = useToast();
  const [categoryRenames, setCategoryRenames] = useState<Array<[string, string]>>([]);
  const common = { settings, defaults, onSave: (patch: Partial<Settings>) => onSavePartial(patch) };
  const on = (v: boolean | undefined) => v !== false;

  const applyRenames = () => {
    if (!user || categoryRenames.length === 0) return;
    const renames = categoryRenames;
    setCategoryRenames([]);
    void applyTaskCategoryRenames(supabase, user.id, renames).then(({ failed }) => {
      if (failed > 0) toast.error("Nie udało się przenieść części zadań do kategorii o nowej nazwie.");
    });
  };

  return (
    <>
      {section === "ogolne" && (
        <SettingsSection
          {...common}
          id="ogolne"
          title="Ogólne"
          keys={["main_view", "dashboard_layout", "disabled_modules"] as const}
        >
          {(d, set: SetField<"main_view" | "dashboard_layout" | "disabled_modules">) => (
            <>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="min-w-48 flex-1">
                  <label htmlFor="main_view" className="form-label">
                    Widok główny:
                  </label>
                  <select
                    id="main_view"
                    value={d.main_view || "calendar"}
                    onChange={(e) => set("main_view", e.target.value)}
                    className="input-field"
                  >
                    <option value="calendar">Kalendarz</option>
                    <option value="tasks">Zadania</option>
                    <option value="day_view">Plan dnia</option>
                  </select>
                </div>
                {d.main_view === "day_view" && (
                  <div className="min-w-48 flex-1">
                    <label htmlFor="dashboard_layout" className="form-label">
                      Układ planu:
                    </label>
                    <select
                      id="dashboard_layout"
                      value={d.dashboard_layout ?? "day"}
                      onChange={(e) => set("dashboard_layout", e.target.value as DashboardLayout)}
                      className="input-field"
                    >
                      <option value="day">Dzień</option>
                      <option value="week">Tydzień (wczoraj, dziś i 5 dni)</option>
                    </select>
                  </div>
                )}
                <div className="flex min-h-11 items-center gap-2 text-sm text-text-secondary">
                  Motyw: <ThemeToggle />
                </div>
              </div>
              <ModulesEditor
                disabled={d.disabled_modules ?? []}
                onChange={(next) => set("disabled_modules", next.length > 0 ? next : null)}
              />
            </>
          )}
        </SettingsSection>
      )}

      {section === "zadania" && (
        <SettingsSection
          {...common}
          id="zadania"
          title="Zadania"
          keys={
            [
              "show_completed",
              "show_notifications",
              "hide_priority_5",
              "task_rollover",
              "task_categories",
              "category_colors",
            ] as const
          }
          afterSave={applyRenames}
        >
          {(d, set) => (
            <>
              <div>
                <Switch
                  id="show_completed"
                  label="Pokaż wykonane zadania"
                  checked={on(d.show_completed)}
                  onChange={(v) => set("show_completed", v)}
                />
                <Switch
                  id="show_notifications"
                  label="Pokaż zadania cykliczne"
                  checked={on(d.show_notifications)}
                  onChange={(v) => set("show_notifications", v)}
                />
                <Switch
                  id="hide_priority_5"
                  label="Ukryj priorytet 5 (Ludzie)"
                  checked={on(d.hide_priority_5)}
                  onChange={(v) => set("hide_priority_5", v)}
                />
                <Switch
                  id="task_rollover"
                  label="Przenoś zaległe zadania na dziś"
                  checked={on(d.task_rollover)}
                  onChange={(v) => set("task_rollover", v)}
                />
                <p className="-mt-1 mb-1 text-xs text-text-secondary">
                  Niewykonane zadania z minionych dni dostają dzisiejszą datę (raz na dobę, po otwarciu aplikacji). Bez
                  zadań cyklicznych i rachunków stałych.
                </p>
              </div>
              <TaskCategoriesEditor
                value={d.task_categories}
                onChange={(next) => set("task_categories", next)}
                onRenamesChange={setCategoryRenames}
                colors={d.category_colors}
                onColorsChange={(next) => set("category_colors", next)}
              />
            </>
          )}
        </SettingsSection>
      )}

      {section === "nawyki" && (
        <SettingsSection
          {...common}
          id="nawyki"
          title="Nawyki i plan dnia"
          keys={
            [
              "show_habits",
              "custom_habits",
              "show_water_tracker",
              "show_mood_tracker",
              "mood_options",
              "expanded_widgets",
              "energy_mode_enabled",
              "energy_profiles",
            ] as const
          }
        >
          {(d, set) => (
            <>
              <div>
                <Switch
                  id="show_habits"
                  label="Pokaż sekcję nawyków"
                  checked={on(d.show_habits)}
                  onChange={(v) => set("show_habits", v)}
                />
                <Switch
                  id="show_water_tracker"
                  label="Pokaż tracker wody"
                  checked={on(d.show_water_tracker)}
                  onChange={(v) => set("show_water_tracker", v)}
                />
                <Switch
                  id="show_mood_tracker"
                  label="Pokaż śledzenie nastroju"
                  checked={Boolean(d.show_mood_tracker)}
                  onChange={(v) => set("show_mood_tracker", v)}
                />
              </div>
              <fieldset>
                <legend className="form-label">Zawsze rozwinięte na planie dnia</legend>
                <p className="mb-1 text-sm text-text-secondary">
                  Pozostałe są zwinięte do ikony z wartością i rozwijają się po kliknięciu. Wydatki, kroki i tętno są
                  tylko do odczytu.
                </p>
                {DASHBOARD_WIDGETS.map((widget) => (
                  <Switch
                    key={widget.id}
                    id={`expanded_${widget.id}`}
                    label={widget.label}
                    checked={(d.expanded_widgets ?? []).includes(widget.id)}
                    onChange={(v) =>
                      set(
                        "expanded_widgets",
                        v
                          ? [...(d.expanded_widgets ?? []), widget.id]
                          : (d.expanded_widgets ?? []).filter((id) => id !== widget.id)
                      )
                    }
                  />
                ))}
              </fieldset>
              {d.show_habits !== false && (
                <HabitsEditor
                  value={resolveHabits({ ...settings, ...d })}
                  onChange={(next) => set("custom_habits", next)}
                />
              )}
              {d.show_mood_tracker && (
                <MoodsEditor value={d.mood_options ?? DEFAULT_MOODS} onChange={(next) => set("mood_options", next)} />
              )}
              <MoodConsentControl />
              <div>
                <Switch
                  id="energy_mode_enabled"
                  label="Tryb energii"
                  checked={Boolean(d.energy_mode_enabled)}
                  onChange={(v) => set("energy_mode_enabled", v)}
                />
                <p className="text-xs text-text-secondary">
                  Poziom wybierasz w porannym briefingu (musi być włączony). Zawęża plan dnia tylko na dziś; niczego nie
                  usuwa ani nie przenosi.
                </p>
              </div>
              {d.energy_mode_enabled && (
                <EnergyProfilesEditor
                  value={normalizeEnergyProfiles(d.energy_profiles)}
                  onChange={(next) => set("energy_profiles", next)}
                />
              )}
            </>
          )}
        </SettingsSection>
      )}

      {section === "zdrowie" && (
        <SettingsSection
          {...common}
          id="cele"
          title="Cele dzienne"
          keys={["water_goal_l", "daily_steps_goal"] as const}
        >
          {(d, set) => (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="water_goal_l" className="form-label">
                  Cel wody (l)
                </label>
                <input
                  id="water_goal_l"
                  type="number"
                  min="0.5"
                  max="10"
                  step="0.1"
                  value={d.water_goal_l ?? 2}
                  onChange={(e) => set("water_goal_l", Number.parseFloat(e.target.value) || 0)}
                  className="input-field"
                  required
                />
              </div>
              <div>
                <label htmlFor="daily_steps_goal" className="form-label">
                  Cel kroków
                </label>
                <input
                  id="daily_steps_goal"
                  type="number"
                  min="0"
                  step="1000"
                  value={d.daily_steps_goal || 10000}
                  onChange={(e) => set("daily_steps_goal", Number.parseInt(e.target.value) || 0)}
                  className="input-field"
                />
              </div>
            </div>
          )}
        </SettingsSection>
      )}
      {section === "briefing" && (
        <SettingsSection
          {...common}
          id="briefing"
          title="Briefing dnia"
          keys={
            [
              "brief_morning_enabled",
              "brief_evening_enabled",
              "brief_morning_time",
              "brief_evening_time",
              "brief_evening_mode",
              "brief_checklist_off",
            ] as const
          }
        >
          {(d, set) => (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-3">
                <Switch
                  id="brief_morning_enabled"
                  label="Pokaż poranny briefing (karta)"
                  checked={on(d.brief_morning_enabled ?? true)}
                  onChange={(v) => set("brief_morning_enabled", v)}
                />
                <Switch
                  id="brief_evening_enabled"
                  label="Pokaż wieczorny briefing (karta)"
                  checked={on(d.brief_evening_enabled ?? true)}
                  onChange={(v) => set("brief_evening_enabled", v)}
                />
              </div>
              <div>
                <label htmlFor="brief_morning_time" className="form-label">
                  Poranny briefing
                </label>
                <input
                  id="brief_morning_time"
                  type="time"
                  step={900}
                  value={d.brief_morning_time ?? "07:00"}
                  onChange={(e) => set("brief_morning_time", e.target.value)}
                  className="input-field"
                  required
                />
              </div>
              <div>
                <label htmlFor="brief_evening_time" className="form-label">
                  Wieczorny briefing
                </label>
                <input
                  id="brief_evening_time"
                  type="time"
                  step={900}
                  value={d.brief_evening_time ?? "21:00"}
                  onChange={(e) => set("brief_evening_time", e.target.value)}
                  className="input-field"
                  required
                />
              </div>
              <div>
                <label htmlFor="brief_evening_mode" className="form-label">
                  Wieczorem pokaż
                </label>
                <select
                  id="brief_evening_mode"
                  value={d.brief_evening_mode ?? "both"}
                  onChange={(e) => set("brief_evening_mode", e.target.value as BriefEveningMode)}
                  className="input-field"
                >
                  <option value="both">Podsumowanie dnia i plan na jutro</option>
                  <option value="summary">Podsumowanie dnia</option>
                  <option value="tomorrow">Plan na jutro</option>
                </select>
              </div>
              <p className="text-xs text-text-muted sm:col-span-3">Godzina zaokrąglana w górę do pełnego kwadransa.</p>

              <fieldset className="sm:col-span-3">
                <legend className="form-label">Wieczorem wymagaj uzupełnienia:</legend>
                <p className="mb-2 text-xs text-text-muted">
                  Pozycja pojawia się tylko wtedy, gdy jej moduł jest włączony. Czas pracy – gdy tego dnia powstał wpis
                  automatyczny, pisma – gdy na ten dzień wypadał termin odpowiedzi.
                </p>
                <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
                  {BRIEF_CHECKLIST_ITEMS.map((item) => (
                    <Switch
                      key={item.key}
                      id={`brief_checklist_${item.key}`}
                      label={item.label}
                      checked={isChecklistItemOn(item.key, d.brief_checklist_off)}
                      onChange={(v) => {
                        const off = (d.brief_checklist_off ?? []).filter((key) => key !== item.key);
                        set("brief_checklist_off", v ? off : [...off, item.key]);
                      }}
                    />
                  ))}
                </div>
              </fieldset>
            </div>
          )}
        </SettingsSection>
      )}

      {section === "finanse" && (
        <SettingsSection
          {...common}
          id="finanse"
          title="Finanse"
          keys={
            [
              "show_budget_items",
              "daily_spending_categories",
              "daily_spending_limit",
              "year_report_categories",
            ] as const
          }
        >
          {(d, set) => (
            <>
              <Switch
                id="show_budget_items"
                label="Pokaż planowane wydatki"
                checked={on(d.show_budget_items)}
                onChange={(v) => set("show_budget_items", v)}
              />
              <FinanceSettings
                dailyCategories={d.daily_spending_categories ?? []}
                onDailyCategoriesChange={(next) => set("daily_spending_categories", next)}
                dailyLimit={d.daily_spending_limit}
                onDailyLimitChange={(next) => set("daily_spending_limit", next)}
                reportCategories={d.year_report_categories ?? []}
                onReportCategoriesChange={(next) => set("year_report_categories", next)}
              />
            </>
          )}
        </SettingsSection>
      )}

      {section === "sortowanie" && (
        <SettingsSection
          {...common}
          id="sortowanie"
          title="Sortowanie"
          keys={
            [
              "sort_order",
              "sort_notes",
              "sort_shopping",
              "sort_movies",
              "sort_recipes",
              "sort_people",
              "sort_bills",
            ] as const
          }
        >
          {(d, set) => (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <SortSelect
                id="sort_order"
                label="Zadania:"
                value={d.sort_order || "priority"}
                onChange={(v) => set("sort_order", v)}
                options={[
                  ["priority", "Priorytet"],
                  ["due_date", "Data wykonania"],
                  ["alphabetical", "Alfabetycznie"],
                  ["due_date_alphabetical", "Data i alfabetycznie"],
                ]}
              />
              <SortSelect
                id="sort_notes"
                label="Notatki:"
                value={d.sort_notes || "updated_desc"}
                onChange={(v) => set("sort_notes", v)}
                options={[
                  ["updated_desc", "Data aktualizacji"],
                  ["alphabetical", "Alfabetycznie"],
                ]}
              />
              <SortSelect
                id="sort_shopping"
                label="Listy zakupów:"
                value={d.sort_shopping || "updated_desc"}
                onChange={(v) => set("sort_shopping", v)}
                options={[
                  ["updated_desc", "Data aktualizacji"],
                  ["alphabetical", "Alfabetycznie"],
                ]}
              />
              <SortSelect
                id="sort_movies"
                label="Filmy i seriale:"
                value={d.sort_movies || "updated_desc"}
                onChange={(v) => set("sort_movies", v)}
                options={[
                  ["updated_desc", "Data aktualizacji"],
                  ["alphabetical", "Alfabetycznie"],
                  ["rating", "Wg oceny"],
                ]}
              />
              <SortSelect
                id="sort_recipes"
                label="Przepisy:"
                value={d.sort_recipes || "category"}
                onChange={(v) => set("sort_recipes", v)}
                options={[
                  ["category", "Kategorie"],
                  ["alphabetical", "Alfabetycznie"],
                  ["created_desc", "Data dodania"],
                ]}
              />
              <SortSelect
                id="sort_people"
                label="Ludzie:"
                value={d.sort_people || "alphabetical"}
                onChange={(v) => set("sort_people", v)}
                options={[
                  ["alphabetical", "Alfabetycznie"],
                  ["priority", "Priorytet"],
                ]}
              />
              <SortSelect
                id="sort_bills"
                label="Finanse:"
                value={resolveBillSort(d.sort_bills, DEFAULT_BILL_SORT)}
                onChange={(v) => set("sort_bills", v)}
                options={[
                  [DEFAULT_BILL_SORT, "Domyślne (wg dat)"],
                  ...BILL_SORT_OPTIONS.map(([v, l]): [string, string] => [v, l]),
                ]}
              />
            </div>
          )}
        </SettingsSection>
      )}

      {section === "udostepnianie" && (
        <SettingsSection {...common} id="udostepnianie" title="Udostępnianie" keys={["users"] as const}>
          {(d, set) => {
            const users = d.users ?? [];
            return <TrustedUsersField users={users} onChange={(next) => set("users", next)} />;
          }}
        </SettingsSection>
      )}
    </>
  );
}
