// pages/notes/recipes.tsx

import dynamic from "next/dynamic";
import { useState, useCallback, useMemo } from "react";
import LoadGate from "@/components/ui/LoadGate";
import { SkeletonList } from "@/components/ui/Skeleton";
import { AddButton } from "@/components/ui/CommonButtons";
import { LeaveListButton, SharedListSwitcher } from "@/components/sharing/SharedListControls";
import { useRecipes } from "@/hooks/db/useRecipes";
import { useQuickAction } from "@/hooks/useQuickAction";
import { useSharing, useSharedContent } from "@/hooks/db/useSharing";
import { useSettings } from "@/hooks/db/useSettings";
import { collectProducts, sortRecipes } from "@/lib/recipeUtils";
import type { NewRecipe, Recipe } from "@/types/recipes";
import type { OwnSharing } from "@/types/shares";
import Seo from "@/components/ui/SEO";

const RecipeForm = dynamic(() => import("@/components/recipes/RecipeForm"), { ssr: false });
const RecipesList = dynamic(() => import("@/components/recipes/RecipesList"), { ssr: false });

export default function RecipesPage() {
  const [showForm, setShowForm] = useState(false);
  const { recipes, products, loading, fetching, addRecipe, editRecipe, deleteRecipe } = useRecipes();

  const { settings } = useSettings();
  const { outgoing, people, viewed, view, shareWith, removeShare, leave } = useSharing("recipes");
  const shared = useSharedContent<Omit<Recipe, "user_id">>("recipes", viewed?.id ?? null);
  const sharedRecipes = useMemo(
    () =>
      sortRecipes(
        (shared.rows ?? []).map((r) => ({ ...r, user_id: viewed?.id ?? "" })),
        settings?.sort_recipes
      ),
    [shared.rows, viewed?.id, settings?.sort_recipes]
  );
  const sharedProducts = useMemo(() => collectProducts([], sharedRecipes), [sharedRecipes]);
  const nameKey = (recipe: Recipe) => recipe.name.trim().toLocaleLowerCase("pl");
  const myNames = useMemo(() => new Set(recipes.map(nameKey)), [recipes]);
  const sharing: OwnSharing = {
    outgoing,
    onShare: shareWith,
    onRemove: (share) => void removeShare(share),
  };

  const copyRecipe = ({ name, category, products: items, description, ingredients, yield_g }: Recipe) =>
    addRecipe({ name, category, products: items, description, ingredients, yield_g });

  useQuickAction({ onActionAdd: () => setShowForm(true) });

  const handleAdd = useCallback(
    async (recipe: NewRecipe): Promise<boolean> => {
      const created = await addRecipe(recipe);
      if (created) setShowForm(false);
      return Boolean(created);
    },
    [addRecipe]
  );

  return (
    <>
      <Seo
        title="Przepisy"
        description="Zbieraj przepisy z listą składników w kategoriach: śniadania, zupy, dania główne, przystawki, sałatki i desery."
        canonical="https://www.dzisiaj.fun/notes/recipes"
      />
      <div className="page-column">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="page-title">Przepisy</h1>
          {viewed ? (
            <LeaveListButton onClick={() => void leave(viewed)} />
          ) : (
            <div className="flex items-center gap-2">
              {!showForm && <AddButton onClick={() => setShowForm(true)} />}
            </div>
          )}
        </div>

        <SharedListSwitcher people={people} viewed={viewed} onView={view} />

        {!viewed && showForm && (
          <section className="mb-6">
            <RecipeForm
              products={products}
              loading={loading}
              onSubmit={handleAdd}
              onCancel={() => setShowForm(false)}
              focusNameOnOpen
            />
          </section>
        )}

        <section>
          <LoadGate queries={[viewed ? "shared-content" : "recipes"]} message="Nie udało się pobrać przepisów.">
            {(viewed ? shared.loading : fetching && recipes.length === 0) && <SkeletonList count={4} variant="card" />}
            {viewed && !shared.loading && (
              <RecipesList
                key={viewed.id}
                recipes={sharedRecipes}
                products={sharedProducts}
                copy={{ isMine: (r) => myNames.has(nameKey(r)), onCopy: copyRecipe }}
              />
            )}
            {!viewed && !(fetching && recipes.length === 0) && (
              <RecipesList
                sharing={sharing}
                recipes={recipes}
                products={products}
                loading={loading}
                onEdit={editRecipe}
                onDelete={deleteRecipe}
              />
            )}
          </LoadGate>
        </section>
      </div>
    </>
  );
}
