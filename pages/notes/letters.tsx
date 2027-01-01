// pages/notes/letters.tsx

import dynamic from "next/dynamic";
import { useState, useCallback } from "react";
import LoadGate from "@/components/ui/LoadGate";
import { SkeletonList } from "@/components/ui/Skeleton";
import { AddButton } from "@/components/ui/CommonButtons";
import { useLetters } from "@/hooks/db/useLetters";
import Seo from "@/components/ui/SEO";

const LetterForm = dynamic(() => import("@/components/letters/LetterForm"), { ssr: false });
const LetterList = dynamic(() => import("@/components/letters/LetterList"), { ssr: false });

export default function LettersPage() {
  const [showForm, setShowForm] = useState(false);
  const [refreshToken, setRefreshToken] = useState(0);
  const triggerRefresh = useCallback(() => setRefreshToken((t) => t + 1), []);
  const { fetching } = useLetters();

  return (
    <>
      <Seo
        title="Pisma"
        description="Śledź wnioski o udostępnienie informacji publicznej, skargi, zgłoszenia wykroczeń i inną korespondencję urzędową razem z terminami odpowiedzi i załącznikami."
        canonical="https://www.dzisiaj.fun/notes/letters"
      />
      <div className="page-column">
        <div className="mb-6 flex items-center justify-between gap-2">
          <h1 className="page-title">Pisma</h1>
          {!showForm && <AddButton onClick={() => setShowForm(true)} />}
        </div>

        {showForm && (
          <section className="mb-6">
            <LetterForm
              onCancel={() => setShowForm(false)}
              onChange={() => {
                setShowForm(false);
                triggerRefresh();
              }}
            />
          </section>
        )}

        <section>
          <LoadGate queries={["letters"]} message="Nie udało się pobrać pism.">
            {fetching ? <SkeletonList count={4} variant="card" /> : <LetterList refreshToken={refreshToken} />}
          </LoadGate>
        </section>
      </div>
    </>
  );
}
