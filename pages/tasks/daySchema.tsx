// pages/tasks/daySchema.tsx

import React, { useMemo, useState } from "react";
import { format } from "date-fns";
import { useDaySchemas } from "@/hooks/db/useDaySchemas";
import { Schema, ScheduleItem } from "@/types/schemas";
import { getAppDateTime } from "@/lib/dateUtils";
import DaySchemaForm from "@/components/daySchema/DaySchemaForm";
import { defaultSchemaFor, sortSchemas } from "@/lib/daySchemas";
import { AddButton, EditButton, DeleteButton, CopyButton } from "@/components/ui/CommonButtons";
import NoResultsState from "@/components/ui/NoResultsState";
import LoadGate from "@/components/ui/LoadGate";
import { SkeletonDaySchema } from "@/components/ui/Skeleton";
import Seo from "@/components/ui/SEO";

export default function DaySchemaPage() {
  const { schemas, loading, fetching, fetchSchemas, deleteSchema, duplicateSchema } = useDaySchemas();
  const [editing, setEditing] = useState<Schema | undefined>(undefined);
  const [showForm, setShowForm] = useState(false);
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);

  const now = getAppDateTime();
  const currentTime = format(now, "HH:mm");
  const currentDay = (now.getDay() + 6) % 7;

  // Kliknięty na liście; bez wyboru (lub po usunięciu) – obowiązujący dzisiaj.
  const activeSchema =
    schemas?.find((s) => s.id === selectedId) ?? defaultSchemaFor(schemas ?? [], currentDay) ?? undefined;
  const isForToday = activeSchema?.days?.includes(currentDay) ?? false;

  const sortedEntries: ScheduleItem[] = useMemo(() => {
    if (!activeSchema?.entries) return [];
    return [...activeSchema.entries].sort((a, b) => a.time.localeCompare(b.time));
  }, [activeSchema]);

  const openNew = () => {
    setEditing(undefined);
    setShowForm(true);
  };

  const openEdit = (schema: Schema) => {
    setEditing(schema);
    setShowForm(true);
  };

  const closeForm = () => {
    setEditing(undefined);
    setShowForm(false);
  };

  return (
    <>
      <Seo
        title="Plan dnia"
        description="Ułóż stały plan dnia z godzinami, np. poranną i wieczorną rutynę, i korzystaj z niego w widoku dnia."
        canonical="https://www.dzisiaj.fun/tasks/daySchema"
      />
      <div className="page-column">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="page-title">Plan dnia</h1>
          {!showForm && <AddButton onClick={openNew} />}
        </div>

        {showForm && (
          <section className="mb-6">
            <DaySchemaForm
              initialSchema={editing}
              onCancel={closeForm}
              onSchemaSaved={() => {
                void fetchSchemas();
                closeForm();
              }}
            />
          </section>
        )}

        <LoadGate queries={["day_schemas"]} message="Nie udało się pobrać schematów dnia.">
          {fetching ? (
            <SkeletonDaySchema rows={4} />
          ) : (
            <ul className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {sortSchemas(schemas).map((schema) => (
                <li
                  key={schema.id}
                  className={`card flex items-center justify-between border p-3 ${
                    schema.id === activeSchema?.id ? "border-primary" : "border-line"
                  }`}
                >
                  <button
                    type="button"
                    aria-pressed={schema.id === activeSchema?.id}
                    onClick={() => setSelectedId(schema.id)}
                    className="ml-1 flex min-h-11 flex-1 cursor-pointer flex-wrap items-center gap-2 text-left"
                  >
                    <span className="font-bold text-text">{schema.name}</span>
                    {schema.is_default && (
                      <span className="rounded-full border border-line px-2 py-0.5 text-sm text-text-secondary">
                        domyślny
                      </span>
                    )}
                  </button>
                  <div className="flex shrink-0 gap-1.5">
                    <CopyButton onClick={() => void duplicateSchema(schema)} />
                    <EditButton onClick={() => openEdit(schema)} />
                    <DeleteButton onClick={() => deleteSchema(schema.id || "")} />
                  </div>
                </li>
              ))}
              {schemas.length === 0 && !loading && (
                <li>
                  <NoResultsState text="schematów dnia" />
                </li>
              )}
            </ul>
          )}

          <div className="card mb-6 p-5">
            {activeSchema && <h2 className="mb-2 font-bold text-text">{activeSchema.name}</h2>}
            {sortedEntries.length > 0 ? (
              <div className="relative border-line py-2">
                {isForToday && <CurrentTimeLine entries={sortedEntries} currentTime={currentTime} />}

                {sortedEntries.map((entry) => (
                  <div key={entry.time} className="relative mb-3 flex items-center space-x-2">
                    <span className="flex h-6 w-12 shrink-0 items-center text-sm font-bold text-text-muted">
                      {entry.time}
                    </span>
                    <span className="text-lg font-medium text-text">{entry.label}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-2 text-sm font-medium text-text-muted">
                Ten schemat nie ma jeszcze żadnych punktów w planie dnia.
              </p>
            )}
          </div>
        </LoadGate>
      </div>
    </>
  );
}

function CurrentTimeLine({ entries, currentTime }: { readonly entries: ScheduleItem[]; readonly currentTime: string }) {
  const slotHeight = 36;
  const index = entries.findIndex((entry) => entry.time >= currentTime);
  const offset = index >= 0 ? index * slotHeight : entries.length * slotHeight;

  return (
    <div className="absolute left-0 z-10 w-full transition-all duration-500 ease-in-out" style={{ top: offset + 8 }}>
      <div className="absolute -left-4 h-0.5 w-[calc(100%+1rem)] bg-danger-solid opacity-80" />
      <div className="absolute -top-1.5 -left-5.25 h-3 w-3 rounded-full bg-danger-solid" />
    </div>
  );
}
