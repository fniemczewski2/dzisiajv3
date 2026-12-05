// __tests__/pages/mealsPage.test.tsx
//
// Ekran „Posiłki”: bez zgody nie pokazuje dziennika, po zgodzie i zapisaniu profilu widać normy,
// listę posiłków dnia i realizację norm. Usunięcie profilu pyta toastem (cofnięcie zgody kasuje dane).

import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

const h = vi.hoisted(() => ({
  profile: null as Record<string, unknown> | null,
  hasConsent: false,
  meals: [] as unknown[],
  items: [] as unknown[],
  addMeal: vi.fn(async () => undefined),
  deleteProfile: vi.fn(async () => undefined),
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), confirm: vi.fn(async () => true) },
}));

vi.mock("@/components/ui/SEO", () => ({ default: () => null }));
vi.mock("@/lib/dateUtils", () => ({ getAppDate: () => "2026-11-27" }));
vi.mock("@/lib/health/time", () => ({ addDaysToDate: (date: string) => date }));
vi.mock("@/providers/ToastProvider", () => ({ useToast: () => ({ toast: h.toast }) }));
vi.mock("@/hooks/db/useDietProfile", () => ({
  useDietProfile: () => ({
    profile: h.profile,
    hasConsent: h.hasConsent,
    loading: false,
    saving: false,
    saveProfile: vi.fn(async () => true),
    deleteProfile: h.deleteProfile,
  }),
}));
vi.mock("@/hooks/db/useFoodProducts", () => ({
  useFoodProducts: () => ({
    products: [],
    byId: new Map(),
    fetching: false,
    loading: false,
    searching: false,
    addProduct: vi.fn(),
    searchExternal: vi.fn(),
    saveCandidate: vi.fn(),
  }),
}));
vi.mock("@/hooks/db/useRecipes", () => ({
  useRecipes: () => ({ recipes: [], products: [], loading: false }),
}));
vi.mock("@/hooks/db/useMeals", () => ({
  useMeals: () => ({
    meals: h.meals,
    items: h.items,
    fetching: false,
    addMeal: h.addMeal,
    deleteMeal: vi.fn(),
    addItem: vi.fn(),
    setItemAmount: vi.fn(),
    deleteItem: vi.fn(),
  }),
}));

import MealsPage from "@/pages/meals";

const profile = {
  sex: "male",
  age: 21,
  weightKg: 75,
  heightCm: 180,
  activity: "moderate",
  diet: "vegetarian",
  exclusions: [],
};

beforeEach(() => {
  h.profile = null;
  h.hasConsent = false;
  h.meals = [];
  h.items = [];
  h.addMeal.mockClear();
  h.deleteProfile.mockClear();
  Object.values(h.toast).forEach((fn) => "mockClear" in fn && fn.mockClear());
});

describe("strona /meals", () => {
  it("bez zgody pokazuje tylko ekran zgody", () => {
    render(<MealsPage />);
    expect(screen.getByText(/Zgoda na przetwarzanie danych o żywieniu/)).toBeInTheDocument();
    expect(screen.queryByText("Dodaj posiłek")).not.toBeInTheDocument();
  });

  it("formularz profilu odblokowuje się dopiero po zaznaczeniu zgody", () => {
    render(<MealsPage />);
    expect(screen.queryByText("Profil żywieniowy")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox"));
    expect(screen.getByText("Profil żywieniowy")).toBeInTheDocument();
  });

  it("po zapisaniu profilu widać normy, dziennik i realizację norm", () => {
    h.hasConsent = true;
    h.profile = profile;
    render(<MealsPage />);
    expect(screen.getByText(/Normy dzienne/)).toBeInTheDocument();
    expect(screen.getByText("Dodaj posiłek")).toBeInTheDocument();
    expect(screen.getByText("Realizacja norm")).toBeInTheDocument();
    expect(screen.getByText("Niedobory i nadmiary")).toBeInTheDocument();
  });

  it("dodanie posiłku przekazuje wybraną porę", () => {
    h.hasConsent = true;
    h.profile = profile;
    render(<MealsPage />);
    fireEvent.change(screen.getByLabelText("Pora:"), { target: { value: "dinner" } });
    fireEvent.click(screen.getByRole("button", { name: "Dodaj posiłek: Kolacja" }));
    expect(h.addMeal).toHaveBeenCalledWith("dinner");
  });

  it("usunięcie profilu pyta toastem przed cofnięciem zgody", async () => {
    h.hasConsent = true;
    h.profile = profile;
    render(<MealsPage />);
    fireEvent.click(screen.getByRole("button", { name: "Usuń profil żywieniowy" }));
    await vi.waitFor(() => expect(h.deleteProfile).toHaveBeenCalled());
    expect(h.toast.confirm).toHaveBeenCalled();
  });
});
