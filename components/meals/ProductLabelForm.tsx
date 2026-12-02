// components/meals/ProductLabelForm.tsx
//
// Produkt wpisany z etykiety. Rozporządzenie 1169/2011 nakazuje podać na opakowaniu siedem wartości
// na 100 g (albo 100 ml): wartość energetyczną, tłuszcz, w tym kwasy nasycone, węglowodany, w tym cukry,
// białko i sól. Tylko o nie pytamy – mikroelementy zostają puste i uzupełnia je baza produktów,
// bo etykieta ich nie podaje.
//
// Sól przeliczamy na sód (1 g soli = 400 mg sodu), bo normy IŻŻ dotyczą sodu.

import React, { useId, useState } from "react";
import { FormButtons } from "@/components/ui/CommonButtons";
import { sodiumFromSalt } from "@/lib/nutrition/openFoodFacts";
import type { NewFoodProduct, ProductBasis } from "@/types/meals";

interface Props {
  loading?: boolean;
  onSave: (product: NewFoodProduct) => void;
  onClose: () => void;
}

/** Pola etykiety w kolejności z tabeli wartości odżywczych. */
const LABEL_FIELDS = [
  { key: "kcal", label: "Wartość energetyczna (kcal)" },
  { key: "fat_g", label: "Tłuszcz (g)" },
  { key: "saturated_fat_g", label: "w tym kwasy nasycone (g)" },
  { key: "carbs_g", label: "Węglowodany (g)" },
  { key: "sugars_g", label: "w tym cukry (g)" },
  { key: "protein_g", label: "Białko (g)" },
  { key: "salt_g", label: "Sól (g)" },
] as const;

type FieldKey = (typeof LABEL_FIELDS)[number]["key"];

export default function ProductLabelForm({ loading, onSave, onClose }: Readonly<Props>) {
  const id = useId();
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [basis, setBasis] = useState<ProductBasis>("solid");
  const [fiber, setFiber] = useState("");
  const [values, setValues] = useState<Record<FieldKey, string>>({
    kcal: "",
    fat_g: "",
    saturated_fat_g: "",
    carbs_g: "",
    sugars_g: "",
    protein_g: "",
    salt_g: "",
  });

  const number = (raw: string): number | null => {
    // Etykiety w Polsce używają przecinka dziesiętnego.
    const parsed = Number(raw.replace(",", "."));
    return raw.trim() !== "" && Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  };

  const salt = number(values.salt_g);

  const submit = () => {
    if (!name.trim()) return;
    onSave({
      name: name.trim(),
      brand: brand.trim() || null,
      barcode: null,
      source: "label",
      basis,
      kcal: number(values.kcal),
      protein_g: number(values.protein_g),
      carbs_g: number(values.carbs_g),
      sugars_g: number(values.sugars_g),
      fat_g: number(values.fat_g),
      saturated_fat_g: number(values.saturated_fat_g),
      fiber_g: number(fiber),
      sodium_mg: salt === null ? null : sodiumFromSalt(salt),
    });
  };

  return (
    <div className="space-y-3">
      <p className="text-sm text-text-secondary">
        Przepisz tabelę z opakowania. Wartości dotyczą {basis === "liquid" ? "100 ml" : "100 g"} produktu.
      </p>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-name`} className="form-label">
            Nazwa:
          </label>
          <input
            id={`${id}-name`}
            className="input-field"
            value={name}
            maxLength={120}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor={`${id}-brand`} className="form-label">
            Marka:
          </label>
          <input
            id={`${id}-brand`}
            className="input-field"
            value={brand}
            maxLength={80}
            onChange={(e) => setBrand(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor={`${id}-basis`} className="form-label">
            Odniesienie:
          </label>
          <select
            id={`${id}-basis`}
            className="input-field"
            value={basis}
            onChange={(e) => setBasis(e.target.value as ProductBasis)}
          >
            <option value="solid">na 100 g</option>
            <option value="liquid">na 100 ml</option>
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-fiber`} className="form-label">
            Błonnik (g, jeśli podany):
          </label>
          <input
            id={`${id}-fiber`}
            className="input-field tabular-nums"
            inputMode="decimal"
            value={fiber}
            onChange={(e) => setFiber(e.target.value)}
          />
        </div>

        {LABEL_FIELDS.map((field) => (
          <div key={field.key}>
            <label htmlFor={`${id}-${field.key}`} className="form-label">
              {field.label}:
            </label>
            <input
              id={`${id}-${field.key}`}
              className="input-field tabular-nums"
              inputMode="decimal"
              value={values[field.key]}
              onChange={(e) => setValues((prev) => ({ ...prev, [field.key]: e.target.value }))}
            />
          </div>
        ))}
      </div>

      {salt !== null && <p className="text-sm text-text-secondary">Sód z soli: {sodiumFromSalt(salt)} mg / 100 g.</p>}

      <FormButtons onClickSave={submit} onClickClose={onClose} loading={loading} disabled={!name.trim()} />
    </div>
  );
}
