// components/settings/ListSharingSection.tsx
//
// Udostępnianie całych list (notatki i foldery, przepisy, filmy) w Ustawieniach → Udostępnianie. Pojedyncze
// wpisy udostępnia się w ich kartach; tutaj można też odebrać do nich dostęp.

import React from "react";
import MovieSharePanel from "@/components/movies/MovieSharePanel";
import NoteSharePanel from "@/components/notes/NoteSharePanel";
import RecipeSharePanel from "@/components/recipes/RecipeSharePanel";
import { useNotes } from "@/hooks/db/useNotes";
import { useRecipes } from "@/hooks/db/useRecipes";
import { useSharing } from "@/hooks/db/useSharing";
import type { OwnSharing, ShareKind } from "@/types/shares";

function useOwnSharing(kind: ShareKind): OwnSharing {
  const { outgoing, shareWith, removeShare } = useSharing(kind);
  return { outgoing, onShare: shareWith, onRemove: (share) => void removeShare(share) };
}

export default function ListSharingSection() {
  const { notes } = useNotes();
  const { recipes } = useRecipes();
  const noteSharing = useOwnSharing("notes");
  const recipeSharing = useOwnSharing("recipes");
  const movieSharing = useOwnSharing("movies");

  return (
    <>
      <NoteSharePanel {...noteSharing} notes={notes} />
      <RecipeSharePanel {...recipeSharing} recipes={recipes} />
      <MovieSharePanel {...movieSharing} />
    </>
  );
}
