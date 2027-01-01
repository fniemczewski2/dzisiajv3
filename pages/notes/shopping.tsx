// pages/notes/shopping.tsx

import React, { useState } from "react";
import { useShoppingLists } from "@/hooks/db/useShoppingLists";
import ShoppingForm from "@/components/shopping/ShoppingForm";
import ShoppingListView from "@/components/shopping/ShoppingListView";
import LoadGate from "@/components/ui/LoadGate";
import { SkeletonShoppingList } from "@/components/ui/Skeleton";
import { AddButton } from "@/components/ui/CommonButtons";
import Seo from "@/components/ui/SEO";
import { useFocusTarget } from "@/hooks/useFocusTarget";

export default function ShoppingPage() {
  const {
    lists,
    loading,
    fetching,
    addShoppingList,
    editShoppingList,
    updateElements,
    removeElement,
    deleteShoppingList,
  } = useShoppingLists();
  const [showForm, setShowForm] = useState(false);
  useFocusTarget(!fetching);

  const openNew = () => {
    setShowForm(true);
  };

  return (
    <>
      <Seo
        title="Listy zakupów"
        description="Twórz listy zakupów pogrupowane według kategorii i udostępniaj je domownikom."
        canonical="https://www.dzisiaj.fun/notes/shopping"
      />
      <div className="mb-6 flex items-center justify-between">
        <h1 className="page-title">Listy zakupów</h1>
        {!showForm && <AddButton onClick={openNew} />}
      </div>

      {showForm && (
        <div className="mb-6">
          <ShoppingForm
            loading={loading}
            addShoppingList={addShoppingList}
            onChange={() => setShowForm(false)}
            onCancel={() => setShowForm(false)}
          />
        </div>
      )}

      <LoadGate queries={["shopping-lists"]} message="Nie udało się pobrać list zakupów.">
        {fetching && lists.length === 0 ? (
          <div className="flex flex-col gap-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <SkeletonShoppingList key={i} />
            ))}
          </div>
        ) : (
          <ShoppingListView
            lists={lists}
            editShoppingList={editShoppingList}
            updateElements={updateElements}
            removeElement={removeElement}
            deleteShoppingList={deleteShoppingList}
            loading={loading}
          />
        )}
      </LoadGate>
    </>
  );
}
