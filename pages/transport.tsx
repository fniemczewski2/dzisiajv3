// pages/transport.tsx

import ErrorState from "@/components/ui/ErrorState";
import React, { useEffect } from "react";
import SearchBar from "@/components/ui/SearchBar";
import { useTransport } from "@/hooks/db/useTransport";
import NoResultsState from "@/components/ui/NoResultsState";
import { SkeletonStopCard } from "@/components/ui/Skeleton";
import { useToast } from "@/providers/ToastProvider";
import { DeleteButton, FavButton, RefreshButton } from "@/components/ui/CommonButtons";
import Seo from "@/components/ui/SEO";
import { favoriteKey } from "@/shared/stopGrouping";
import type { StopGroup } from "@/types/transport";

/** Odjazdy ze słupków jednego przystanku (ulubione i w pobliżu – ten sam układ). */
function BollardDepartures({
  bollards,
  highlighted = false,
}: Readonly<{ bollards: StopGroup["bollards"]; highlighted?: boolean }>) {
  return (
    <div className="grid min-w-0 gap-3">
      {bollards?.map((bollard) => (
        <div key={bollard.bollard_code} className={highlighted ? "min-w-0 rounded-lg bg-surface/60 p-2" : "min-w-0"}>
          <span className="text-xs font-medium text-text-secondary">{bollard.bollard_code}</span>
          <div className="mt-1 min-w-0">
            {bollard.departures.map((dep) => (
              <div
                key={`${dep.line}-${dep.direction}-${dep.time}`}
                className="grid w-full min-w-0 grid-cols-[2rem_1fr_auto] items-center gap-2 border-b border-line py-1 text-sm last:border-0"
              >
                <span className="truncate font-medium">{dep.line}</span>
                <span className="truncate text-text-secondary" title={dep.direction}>
                  {dep.direction}
                </span>
                <span
                  className={`text-right whitespace-nowrap tabular-nums ${dep.is_realtime ? "font-bold text-primary" : ""}`}
                >
                  {dep.minutes} min
                </span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function TransportPage() {
  const { toast } = useToast();

  const {
    nearbyGroups,
    favoritesGroups,
    locationError,
    searchQuery,
    setSearchQuery,
    suggestions,
    handleSuggestionClick,
    favoriteStops,
    addNearbyToFavorites,
    removeFavoriteStop,
    localityFor,
    loadingNearby,
    loadingFavorites,
    transportError,
    refreshAll,
  } = useTransport(true);

  useEffect(() => {
    if (transportError) {
      toast.error(transportError);
    }
  }, [transportError, toast]);

  const favoriteKeys = new Set(favoriteStops.map(favoriteKey));
  const visibleFavorites = favoritesGroups.filter((group) => favoriteKeys.has(group.key));

  const renderStopTitle = (group: StopGroup) => {
    const locality = localityFor(group);
    return (
      <h3
        className="min-w-0 flex-1 truncate pr-2 font-bold text-primary"
        title={locality ? `${group.stop_name}, ${locality}` : group.stop_name}
      >
        {group.stop_name}
        {locality && <span className="ml-1.5 text-xs font-medium text-text-secondary">{locality}</span>}
      </h3>
    );
  };

  let favoritesContent;

  if (loadingFavorites) {
    favoritesContent = (
      <div className="space-y-4">
        {Array.from({ length: 2 }).map((_, i) => (
          <SkeletonStopCard key={i} departures={4} />
        ))}
      </div>
    );
  } else if (favoriteStops.length === 0) {
    favoritesContent = <NoResultsState text="ulubionych przystanków" />;
  } else if (visibleFavorites.length === 0) {
    favoritesContent = <NoResultsState text="kursów dla wskazanych przystanków" />;
  } else {
    favoritesContent = visibleFavorites.map((group) => (
      <div key={`group_${group.key}`} className="card min-w-0 overflow-hidden p-4">
        <div className="mb-2 flex items-center justify-between border-b border-line pb-2">
          {renderStopTitle(group)}
          <DeleteButton onClick={() => removeFavoriteStop(group.key)} small />
        </div>

        <BollardDepartures bollards={group.bollards} />
      </div>
    ));
  }

  let nearbyContent;

  if (loadingNearby) {
    nearbyContent = (
      <div className="space-y-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <SkeletonStopCard key={i} departures={5} />
        ))}
      </div>
    );
  } else if (locationError) {
    nearbyContent = <ErrorState message={locationError} onRetry={() => void refreshAll()} />;
  } else if (nearbyGroups.length === 0) {
    nearbyContent = <NoResultsState text="przystanków w pobliżu" />;
  } else {
    nearbyContent = nearbyGroups.map((group) => (
      <div key={`nearby_group_${group.key}`} className="card min-w-0 overflow-hidden p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between border-b border-line pb-2">
          {renderStopTitle(group)}
          <div className="flex shrink-0 items-center gap-3">
            {group.distance && (
              <span className="text-xs whitespace-nowrap text-text-secondary">{group.distance} m</span>
            )}
            {/* Toast pokazuje addFavoriteStop – wcześniej pojawiał się podwójnie. */}
            <FavButton
              onClick={() => {
                void addNearbyToFavorites(group);
              }}
              label={`Dodaj do ulubionych: ${group.stop_name}`}
              small
            />
          </div>
        </div>

        <BollardDepartures bollards={group.bollards} highlighted />
      </div>
    ));
  }

  return (
    <>
      <Seo
        title="Komunikacja miejska"
        description="Odjazdy na żywo z ulubionych przystanków i przystanków w pobliżu, autobusy i tramwaje w Poznaniu i Szczecinie."
        canonical="https://www.dzisiaj.fun/transport"
      />
      <div className="page-column">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h1 className="page-title">Komunikacja miejska</h1>
          {/* Pobiera bieżącą lokalizację i ponownie odpytuje o odjazdy – także gdy współrzędne się nie zmieniły. */}
          <RefreshButton onClick={() => void refreshAll()} small />
        </div>

        <div className="space-y-6">
          <SearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Wyszukaj przystanek..."
            suggestions={suggestions}
            onSuggestionClick={handleSuggestionClick}
          />

          <section className="min-w-0">
            <h2 className="section-title mb-3">Ulubione</h2>
            <div className="min-w-0 space-y-4">{favoritesContent}</div>
          </section>

          <section className="min-w-0">
            <h2 className="section-title mb-3">Najbliżej (GPS)</h2>
            <div className="min-w-0 space-y-4">{nearbyContent}</div>
          </section>
        </div>
      </div>
    </>
  );
}
