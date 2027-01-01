// components/recipes/RecipeSharePanel.tsx
//
// Udostępnianie przepisów: całej listy (panel w Ustawieniach) albo jednego przepisu (panel w karcie).

import React, { useMemo } from "react";
import SharePanel from "../sharing/SharePanel";
import { shareCovers } from "@/lib/shares";
import type { Recipe } from "@/types/recipes";
import type { OwnSharing, ShareSubject } from "@/types/shares";

const WHOLE_LIST: ShareSubject = { scope: "all", target: "", label: "Cała lista" };

interface Props extends OwnSharing {
  /** Jeden przepis; bez niego – cała lista. */
  recipe?: Recipe;
  /** Nazwy przepisów do opisu udostępnień w panelu całej listy. */
  recipes?: readonly Recipe[];
  onClose?: () => void;
}

export default function RecipeSharePanel({ recipe, recipes, outgoing, ...rest }: Readonly<Props>) {
  const subject = useMemo<ShareSubject>(
    () => (recipe ? { scope: "item", target: recipe.id, label: recipe.name } : WHOLE_LIST),
    [recipe]
  );
  const names = useMemo(() => new Map(recipes?.map((r) => [r.id, r.name])), [recipes]);

  return (
    <SharePanel
      {...rest}
      outgoing={recipe ? outgoing.filter((s) => shareCovers(s, subject)) : outgoing}
      title={recipe ? "Udostępnianie przepisu" : "Udostępnianie przepisów"}
      description={
        recipe
          ? "Wybrana osoba zobaczy ten przepis, ale go nie zmieni. Może dodać własną kopię."
          : "Wybrana osoba zobaczy wszystkie przepisy, także dodane później, ale ich nie zmieni. Pojedynczy przepis udostępnisz w jego karcie."
      }
      subjects={[subject]}
      describeShare={(s) => {
        if (s.scope === "all") return "Cała lista";
        return recipe ? "Ten przepis" : `Przepis: ${names.get(s.target) ?? "usunięty"}`;
      }}
      className={recipe ? "space-y-4 rounded-lg border border-line bg-surface p-3" : "form-card mb-4 max-w-3xl"}
    />
  );
}
