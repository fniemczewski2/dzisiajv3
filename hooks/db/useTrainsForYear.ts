// hooks/db/useTrainsForYear.ts
//
// Przejazdy z jednego roku (podsumowanie roku) oraz znane długości relacji ze wszystkich lat –
// bilet z inną datą tak samo dobrze opisuje długość trasy, więc uzupełnia przejazdy bez kilometrów.

import { useAuth } from "@/providers/AuthProvider";
import { useQueryState } from "@/hooks/useQueryState";
import { cols } from "@/lib/db/columns";
import { relationKey } from "@/lib/yearSummary/trains";
import type { TrackedTrain } from "@/types/transport";

interface DistanceRow {
  from_station: string;
  to_station: string;
  distance_km: number | null;
}

/** Wiersz user_trains w zakresie potrzebnym podsumowaniu roku. */
interface TrainRow {
  id: string;
  user_id: string;
  created_at: string;
  train_number: string | null;
  train_name: string | null;
  date: string;
  departure_time: string | null;
  from_station: string | null;
  to_station: string | null;
  wagon: string | null;
  seat: string | null;
  distance_km: number | null;
  final_delay: number | null;
  final_recorded_at: string | null;
}

const NO_TRAINS: TrackedTrain[] = [];
const NO_ROWS: DistanceRow[] = [];

export function useTrainsForYear(year: number) {
  const { supabase, user } = useAuth();
  const userId = user?.id;
  const enabled = Boolean(userId);

  const trains = useQueryState<TrackedTrain[]>({
    queryKey: ["trains-year", userId ?? null, year],
    enabled,
    initial: NO_TRAINS,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from("user_trains")
        .select(cols("user_trains"))
        .eq("user_id", userId as string)
        .gte("date", `${year}-01-01`)
        .lte("date", `${year}-12-31`)
        .order("date", { ascending: true })
        .abortSignal(signal);
      if (error) throw error;
      return ((data ?? []) as unknown as TrainRow[]).map((r): TrackedTrain => ({
        id: r.id,
        userId: r.user_id,
        createdAt: r.created_at,
        trainNumber: r.train_number ?? "",
        trainName: r.train_name ?? "",
        date: r.date,
        departureTime: r.departure_time ?? "",
        from: r.from_station ?? "",
        to: r.to_station ?? "",
        wagon: r.wagon ?? "",
        seat: r.seat ?? "",
        distanceKm: r.distance_km,
        finalDelay: r.final_delay,
        finalRecordedAt: r.final_recorded_at,
      }));
    },
  });

  // Odległości ze wszystkich lat – wierszy z wpisaną długością jest niewiele.
  const distances = useQueryState<DistanceRow[]>({
    queryKey: ["train-distances", userId ?? null],
    enabled,
    initial: NO_ROWS,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from("user_trains")
        .select("from_station, to_station, distance_km")
        .eq("user_id", userId as string)
        .not("distance_km", "is", null)
        .abortSignal(signal);
      if (error) throw error;
      return (data ?? []) as unknown as DistanceRow[];
    },
  });

  const knownRelations = new Map<string, number>();
  for (const row of distances.data) {
    if (!row.distance_km || row.distance_km <= 0) continue;
    const key = relationKey(row.from_station, row.to_station);
    knownRelations.set(key, Math.max(knownRelations.get(key) ?? 0, row.distance_km));
  }

  return { trains: trains.data, knownRelations, fetching: trains.fetching || distances.fetching };
}
