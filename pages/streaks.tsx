// pages/streaks.tsx

import { useState } from "react";
import StreakCard from "@/components/streaks/StreakCard";
import StreakForm from "@/components/streaks/StreakForm";
import { useStreaks } from "@/hooks/db/useStreaks";
import { Streak } from "@/types/streaks";
import { AddButton } from "@/components/ui/CommonButtons";
import NoResultsState from "@/components/ui/NoResultsState";
import LoadGate from "@/components/ui/LoadGate";
import { SkeletonList } from "@/components/ui/Skeleton";
import Seo from "@/components/ui/SEO";

export default function StreaksPage() {
  const { streaks, loading, fetching, refetch, deleteStreak, updateStreak, getMilestoneMessage } = useStreaks();
  const [showForm, setShowForm] = useState(false);

  const handleEdit = async (updatedStreak: Streak): Promise<boolean> => {
    const saved = await updateStreak(updatedStreak.id, {
      name: updatedStreak.name,
      start_date: updatedStreak.start_date,
      icon: updatedStreak.icon,
    });
    return Boolean(saved);
  };

  const handleDelete = async (id: string) => {
    await deleteStreak(id);
  };

  const handleFormChange = () => {
    void refetch();
    setShowForm(false);
  };

  const renderStreaks = () => {
    return streaks.length > 0 ? (
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {streaks.map((streak) => (
          <StreakCard
            key={streak.id}
            streak={streak}
            onDelete={handleDelete}
            onEdit={handleEdit}
            getMilestoneMessage={getMilestoneMessage}
            loading={loading}
          />
        ))}
      </div>
    ) : (
      <NoResultsState text="celów" />
    );
  };

  return (
    <>
      <Seo
        title="Postępy"
        description="Śledź nawyki i przedłużaj swoje serie dzień po dniu, zobacz, ile dni z rzędu udało Ci się wytrwać."
        canonical="https://www.dzisiaj.fun/streaks"
      />
      <div className="mb-4 flex items-center justify-between">
        <h1 className="page-title flex flex-nowrap justify-between gap-2">Postępy</h1>
        {!showForm && <AddButton onClick={() => setShowForm(true)} />}
      </div>

      {showForm && <StreakForm onChange={handleFormChange} onCancel={() => setShowForm(false)} />}
      <LoadGate queries={["streaks"]} message="Nie udało się pobrać celów.">
        {fetching ? <SkeletonList count={3} variant="streak" /> : renderStreaks()}
      </LoadGate>
    </>
  );
}
