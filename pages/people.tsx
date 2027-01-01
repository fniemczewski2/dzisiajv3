// pages/people.tsx

import { useFocusTarget } from "@/hooks/useFocusTarget";
import React, { useState } from "react";
import { usePeople } from "@/hooks/db/usePeople";
import { PersonCard } from "@/components/people/PersonCard";
import { PersonForm } from "@/components/people/PersonForm";
import { ImportPeople } from "@/components/people/ImportPeople";
import { ExportPeople } from "@/components/people/ExportPeople";
import { AddButton } from "@/components/ui/CommonButtons";
import SearchBar from "@/components/ui/SearchBar";
import { Person, PersonInsert } from "@/types/people";
import LoadGate from "@/components/ui/LoadGate";
import { SkeletonCard } from "@/components/ui/Skeleton";
import NoResultsState from "@/components/ui/NoResultsState";
import Seo from "@/components/ui/SEO";
import { useToast } from "@/providers/ToastProvider";
import { useSettings } from "@/hooks/db/useSettings";
import { mapPool } from "@/shared/asyncPool";

export default function PeoplePage() {
  const { people, loading, fetching, addPerson, editPerson, deletePerson, logContact } = usePeople();
  useFocusTarget(!fetching);
  const { settings } = useSettings();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingPerson, setEditingPerson] = useState<Person | null>(null);

  const [searchQuery, setSearchQuery] = useState("");

  const { toast } = useToast();

  const handleSave = async (data: PersonInsert | Person) => {
    const saved = editingPerson ? await editPerson(editingPerson.id, data) : await addPerson(data);
    // Zapis się nie udał (komunikat pokazał już hook) – formularz zostaje otwarty z danymi.
    if (!saved) return;
    setIsFormOpen(false);
    setEditingPerson(null);
  };

  const handleImport = async (contacts: PersonInsert[]) => {
    const tick = toast.batch((n) => `Zaimportowano kontakty (${n})`);
    await mapPool(contacts, 3, async (contact) => {
      await addPerson(contact);
      tick();
    });
  };

  const openAddForm = () => {
    setEditingPerson(null);
    setIsFormOpen(true);
  };

  const filteredAndSortedPeople = [...people]
    .filter((person) => {
      if (settings.hide_priority_5 && person.priority === 5) return false;

      const query = searchQuery.toLowerCase();
      const fullName = `${person.first_name || ""} ${person.last_name || ""}`.toLowerCase();
      return fullName.includes(query);
    })
    .sort((a, b) => {
      const lastNameA = (a.last_name || "").trim().toLowerCase();
      const firstNameA = (a.first_name || "").trim().toLowerCase();

      const lastNameB = (b.last_name || "").trim().toLowerCase();
      const firstNameB = (b.first_name || "").trim().toLowerCase();

      const nameA = `${lastNameA} ${firstNameA}`.trim();
      const nameB = `${lastNameB} ${firstNameB}`.trim();

      if (settings.sort_people === "priority") {
        const priorityDiff = (a.priority ?? 0) - (b.priority ?? 0);
        if (priorityDiff !== 0) return priorityDiff;
        return nameA.localeCompare(nameB);
      }

      return nameA.localeCompare(nameB);
    });

  const renderPeopleList = () => {
    if (fetching) {
      return (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonCard key={i} lines={2} />
          ))}
        </div>
      );
    }

    if (filteredAndSortedPeople.length === 0) {
      return <NoResultsState text="kontaktów" isSearch={!!searchQuery} />;
    } else {
      return (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredAndSortedPeople.map((person) => (
            <PersonCard
              key={person.id}
              person={person}
              onEdit={() => setEditingPerson(person)}
              onDelete={() => deletePerson(person.id)}
              onLogContact={() => logContact(person.id)}
            />
          ))}
        </div>
      );
    }
  };

  return (
    <>
      <Seo
        canonical="https://www.dzisiaj.fun/people"
        title="Osoby"
        description="Kontakty bliskich z datami urodzin i imienin, które pojawiają się w kalendarzu."
      />

      <div className="mx-auto flex max-w-4xl flex-col gap-6">
        <div className="flex w-full items-center justify-between">
          <h1 className="page-title">Osoby</h1>

          {!isFormOpen && !editingPerson && (
            <div className="flex flex-wrap gap-2 md:w-auto">
              <ExportPeople people={people} />
              <ImportPeople onImport={handleImport} />
              <AddButton onClick={openAddForm} />
            </div>
          )}
        </div>

        {!isFormOpen && !editingPerson && people.length > 0 && (
          <div className="w-full">
            <SearchBar value={searchQuery} onChange={setSearchQuery} placeholder="Szukaj w osobach…" />
          </div>
        )}
        {isFormOpen || editingPerson ? (
          <PersonForm
            initialData={editingPerson}
            onSave={handleSave}
            onCancel={() => {
              setIsFormOpen(false);
              setEditingPerson(null);
            }}
            loading={loading}
          />
        ) : null}

        <LoadGate queries={["people"]} message="Nie udało się pobrać kontaktów.">
          {!isFormOpen && !editingPerson && renderPeopleList()}
        </LoadGate>
      </div>
    </>
  );
}
