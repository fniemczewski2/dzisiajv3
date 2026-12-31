// pages/notes/recipes.tsx

import dynamic from "next/dynamic";
import { useState, useCallback } from "react";
import { SkeletonList } from "@/components/ui/Skeleton";
import { AddButton } from "@/components/ui/CommonButtons";
import { useRecipes } from "@/hooks/db/useRecipes";
import { useQuickAction } from "@/hooks/useQuickAction";
import type { NewRecipe } from "@/types/recipes";
import Seo from "@/components/ui/SEO";

const RecipeForm = dynamic(() => import("@/components/recipes/RecipeForm"), { ssr: false });
const RecipesList = dynamic(() => import("@/components/recipes/RecipesList"), { ssr: false });

export default function RecipesPage() {
  const [showForm, setShowForm] = useState(false);
  const { recipes, products, loading, fetching, addRecipe, editRecipe, deleteRecipe } = useRecipes();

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
          {!showForm && <AddButton onClick={() => setShowForm(true)} />}
        </div>

        {showForm && (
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
          {fetching && recipes.length === 0 ? (
            <SkeletonList count={4} variant="card" />
          ) : (
            <RecipesList
              recipes={recipes}
              products={products}
              loading={loading}
              onEdit={editRecipe}
              onDelete={deleteRecipe}
            />
          )}
        </section>
      </div>
    </>
  );
}
