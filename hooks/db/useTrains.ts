// hooks/db/useTrains.ts

import { deleteQuestion } from "@/lib/deleteQuestion";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { NotSignedInError } from "@/lib/errors";
import { useState, useCallback, useMemo } from "react";
import { format } from "date-fns";
import { useQueryState } from "@/hooks/useQueryState";
import { TRAIN_PLAN_TICK_MS } from "@/config/timing";
import { useNow } from "@/hooks/useNow";
import { useLatestRef } from "@/hooks/useLatestRef";
import {
  cleanValue,
  currentTrainStop,
  plannedArrival,
  isStatusRelevant,
  plannedDeparture,
  trainTimePhase,
  type TrainLiveDetails,
} from "@/lib/trainPlan";
import { useAuth } from "@/providers/AuthProvider";
import { useToast } from "@/providers/ToastProvider";
import { useRetry } from "@/hooks/useRetry";
import { useUndoableDelete } from "@/hooks/useUndoableDelete";
import { withoutDeleted } from "@/lib/pendingDeletes";
import { restoreAt, undoOptions, UNDONE_EDIT } from "@/lib/undo";
import { isAbortError } from "@/lib/abortUtils";
import { TrackedTrain, TrainInput } from "@/types/transport";
import { cols } from "@/lib/db/columns";
import { compensationTaskDueDate, compensationTaskTitle, qualifiesForCompensation } from "@/lib/trainCompensation";

function mapDbRowToTrain(row: {
  id: string;
  user_id: string;
  train_number: string;
  train_name: string;
  date: string;
  departure_time: string;
  from_station: string;
  to_station: string;
  wagon: string;
  seat: string;
  created_at: string;
  planned_arrival?: string | null;
  needs_review?: boolean | null;
  source?: "manual" | "mail" | null;
  distance_km?: number | null;
  final_delay?: number | null;
  final_status?: string | null;
  final_arrival?: string | null;
  final_recorded_at?: string | null;
  qr_payload?: string | null;
  qr_format?: string | null;
}): TrackedTrain {
  return {
    id: row.id,
    userId: row.user_id,
    trainNumber: row.train_number,
    trainName: row.train_name,
    date: row.date,
    departureTime: row.departure_time,
    from: row.from_station,
    to: row.to_station,
    wagon: row.wagon,
    seat: row.seat,
    createdAt: row.created_at,
    plannedArrival: row.planned_arrival ?? null,
    needsReview: row.needs_review === true,
    source: row.source ?? "manual",
    distanceKm: row.distance_km ?? null,
    finalDelay: row.final_delay ?? null,
    finalStatus: row.final_status ?? null,
    finalArrival: row.final_arrival ?? null,
    finalRecordedAt: row.final_recorded_at ?? null,
    qrPayload: row.qr_payload ?? null,
    qrFormat: row.qr_format === "aztec" || row.qr_format === "qrcode" ? row.qr_format : null,
  };
}

/** Pola formularza z zapisanego wpisu – zapis nadpisuje wiersz, więc kod biletu wraca razem z resztą. */
const toTrainInput = (t: TrackedTrain): TrainInput => ({
  trainNumber: t.trainNumber,
  trainName: t.trainName,
  date: t.date,
  departureTime: t.departureTime,
  from: t.from,
  to: t.to,
  wagon: t.wagon,
  seat: t.seat,
  distanceKm: t.distanceKm ?? null,
  qrPayload: t.qrPayload ?? null,
  qrFormat: t.qrFormat ?? null,
});

/** Ile dni wstecz pokazujemy odbyte podróże. */
const PAST_TRAINS_DAYS = 365;

function departureTimestamp(train: Pick<TrackedTrain, "date" | "departureTime">): number {
  return plannedDeparture(train)?.getTime() ?? 0;
}

/**
 * Podział na pociągi bieżące (w oknie odpytywania PKP PLK), nadchodzące (przed oknem)
 * i odbyte (po oknie). Bieżące i nadchodzące rosnąco, odbyte – najnowsze na górze.
 */
export function splitTrains(
  all: readonly TrackedTrain[],
  nowMs: number
): { current: TrackedTrain[]; upcoming: TrackedTrain[]; past: TrackedTrain[] } {
  const now = new Date(nowMs);
  const current: TrackedTrain[] = [];
  const upcoming: TrackedTrain[] = [];
  const past: TrackedTrain[] = [];
  for (const t of all) {
    const phase = trainTimePhase(t, now);
    if (phase === "current") current.push(t);
    else if (phase === "upcoming") upcoming.push(t);
    else past.push(t);
  }
  current.sort(sortByDepartureAsc);
  upcoming.sort(sortByDepartureAsc);
  past.sort((a, b) => departureTimestamp(b) - departureTimestamp(a));
  return { current, upcoming, past };
}

const sortByDepartureAsc = (a: TrackedTrain, b: TrackedTrain): number =>
  a.date !== b.date ? a.date.localeCompare(b.date) : a.departureTime.localeCompare(b.departureTime);

const NO_TRAINS: TrackedTrain[] = [];

export function useTrains() {
  const { supabase, user } = useAuth();
  const userId = user?.id;
  const [loading, setLoading] = useState<boolean>(false);
  const { toast } = useToast();
  const withRetry = useRetry();
  // Podział odświeżany co minutę – pociąg przechodzi z „nadchodzących” do „bieżących” bez przeładowania.
  const now = useNow(60_000);

  const queryTrains = useCallback(
    async ({ signal }: { signal: AbortSignal }): Promise<TrackedTrain[]> => {
      if (!userId) throw new NotSignedInError();
      try {
        const cutoff = new Date(Date.now() - PAST_TRAINS_DAYS * 24 * 60 * 60 * 1000);
        const cutoffStr = format(cutoff, "yyyy-MM-dd");
        const { data, error } = await withRetry(
          () =>
            supabase
              .from("user_trains")
              .select(cols("user_trains"))
              .eq("user_id", userId)
              .gte("date", cutoffStr)
              .order("date", { ascending: true })
              .order("departure_time", { ascending: true })
              .abortSignal(signal),
          signal
        );
        if (error) throw error;
        return (data || []).map(mapDbRowToTrain);
      } catch (err) {
        if (!isAbortError(err)) toast.error("Błąd pobierania pociągów.", { cause: err });
        throw err;
      }
    },
    [userId, supabase, toast, withRetry]
  );

  const {
    data: allTrains,
    setData: setAllTrains,
    fetching,
    refetch,
  } = useQueryState<TrackedTrain[]>({
    queryKey: ["trains", userId ?? null],
    queryFn: queryTrains,
    initial: NO_TRAINS,
    enabled: Boolean(userId),
  });

  const { current, upcoming, past } = useMemo(() => splitTrains(allTrains, now.getTime()), [allTrains, now]);
  const refresh = useCallback(async () => {
    await refetch();
  }, [refetch]);

  const allTrainsRef = useLatestRef(allTrains);
  const deleteWithUndo = useUndoableDelete();

  const addTrain = useCallback(
    async (trainData: TrainInput) => {
      if (!userId) throw new NotSignedInError();
      setLoading(true);
      const tempId = `temp-${Date.now()}`;
      const optimisticTrain: TrackedTrain = {
        id: tempId,
        userId,
        ...trainData,
        createdAt: new Date().toISOString(),
        plannedArrival: null,
      };
      setAllTrains((prev) => [...prev, optimisticTrain]);

      try {
        const { data, error } = await withRetry(() =>
          supabase
            .from("user_trains")
            .insert([
              {
                user_id: userId,
                train_number: trainData.trainNumber,
                train_name: trainData.trainName,
                date: trainData.date,
                departure_time: trainData.departureTime,
                from_station: trainData.from,
                to_station: trainData.to,
                wagon: trainData.wagon,
                seat: trainData.seat,
                distance_km: trainData.distanceKm ?? null,
                qr_payload: trainData.qrPayload ?? null,
                qr_format: trainData.qrFormat ?? null,
              },
            ])
            .select(cols("user_trains"))
            .single()
        );
        if (error) throw error;

        setAllTrains((prev) => prev.map((t) => (t.id === tempId ? mapDbRowToTrain(data) : t)));
        toast.success("Dodano pociąg");
        return true;
      } catch {
        setAllTrains((prev) => prev.filter((t) => t.id !== tempId));
        toast.error("Błąd zapisywania pociągu.");
        return false;
      } finally {
        setLoading(false);
      }
    },
    [userId, supabase, toast, withRetry, setAllTrains]
  );

  const deleteTrain = useCallback(
    async (id: string) => {
      if (!userId) throw new NotSignedInError();
      const index = allTrainsRef.current.findIndex((t) => t.id === id);
      const removed = allTrainsRef.current[index];
      await deleteWithUndo({
        key: id,
        question: deleteQuestion(removed && `${removed.from} – ${removed.to}`),
        done: "Usunięto pociąg",
        failed: "Błąd usuwania pociągu.",
        hide: () => setAllTrains((prev) => prev.filter((t) => t.id !== id)),
        restore: () => {
          if (removed) setAllTrains((prev) => restoreAt(prev, index, removed, (t) => t.id === id));
        },
        job: { kind: "row", table: "user_trains", match: { id: id, user_id: userId } },
      });
    },
    [userId, allTrainsRef, setAllTrains, deleteWithUndo]
  );

  /**
   * Poprawka wpisu (np. odczytanego z biletu w poczcie). Zapis zawsze zdejmuje znacznik „do sprawdzenia”
   * – zatwierdzenie bez zmian to zapis tych samych danych.
   */
  const updateTrain = useCallback(
    async function save(id: string, trainData: TrainInput, undoTo?: { needsReview: boolean }): Promise<boolean> {
      if (!userId) throw new NotSignedInError();
      const previous = allTrainsRef.current;
      const before = previous.find((t) => t.id === id);
      const needsReview = undoTo?.needsReview ?? false;
      setAllTrains((prev) => prev.map((t) => (t.id === id ? { ...t, ...trainData, needsReview } : t)));
      try {
        const { data, error } = await withRetry(() =>
          supabase
            .from("user_trains")
            .update({
              train_number: trainData.trainNumber,
              train_name: trainData.trainName,
              date: trainData.date,
              departure_time: trainData.departureTime,
              from_station: trainData.from,
              to_station: trainData.to,
              wagon: trainData.wagon,
              seat: trainData.seat,
              needs_review: needsReview,
              ...(trainData.distanceKm === undefined ? {} : { distance_km: trainData.distanceKm ?? null }),
              // Tylko gdy formularz niesie wartość: pominięcie pola zachowuje kod zapisany przy imporcie.
              ...(trainData.qrPayload === undefined
                ? {}
                : { qr_payload: trainData.qrPayload, qr_format: trainData.qrFormat ?? null }),
            })
            .eq("id", id)
            .eq("user_id", userId)
            .select(cols("user_trains"))
            .single()
        );
        if (error) throw error;
        setAllTrains((prev) => prev.map((t) => (t.id === id ? mapDbRowToTrain(data) : t)));
        if (undoTo) toast.success(UNDONE_EDIT);
        else
          toast.success(
            "Zapisano pociąg",
            before
              ? undoOptions(() => save(id, toTrainInput(before), { needsReview: Boolean(before.needsReview) }))
              : undefined
          );
        return true;
      } catch {
        setAllTrains(previous);
        toast.error("Błąd zapisywania pociągu.");
        return false;
      }
    },
    [userId, supabase, allTrainsRef, toast, withRetry, setAllTrains]
  );

  return {
    updateTrain,
    /** W oknie odpytywania PKP PLK (status na żywo). */
    currentTrains: current,
    /** Przed oknem – bez zapytań do PKP PLK. */
    upcomingTrains: upcoming,
    /** Po oknie – bez zapytań do PKP PLK, najnowsze na górze. */
    pastTrains: past,
    refresh,
    addTrain,
    deleteTrain,
    fetching,
    loading,
  };
}

/**
 * Bilety na konkretny dzień – do planu dnia (cały wybrany dzień, bez podziału na okna).
 */

export function useTrainsForDate(dateStr: string) {
  const { supabase, user } = useAuth();
  const userId = user?.id;
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(dateStr);

  const query = useQuery({
    queryKey: ["trains-for-date", userId ?? null, dateStr],
    enabled: Boolean(userId) && validDate,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from("user_trains")
        .select(cols("user_trains"))
        .eq("user_id", userId as string)
        .eq("date", dateStr)
        .order("departure_time", { ascending: true })
        .abortSignal(signal);
      if (error) throw error;
      return withoutDeleted((data || []).map(mapDbRowToTrain)).sort(sortByDepartureAsc);
    },
  });
  const refetch = query.refetch;
  const refresh = useCallback(async () => {
    await refetch();
  }, [refetch]);

  return { trains: userId && validDate && !query.error ? (query.data ?? NO_TRAINS) : NO_TRAINS, refresh };
}

export interface TrainStatusOptions {
  refreshMs?: number;
  enabled?: boolean;
}

interface TrainStatusData {
  delay: number;
  platform: string;
  status: string;
  loading: boolean;
  estimatedArrival: string;
  hide: boolean;
  /** Numer z biletu nie pasuje do rozkładu PLK – kurs dopasowano po stacji i godzinie odjazdu. */
  matchedByDeparture: boolean;
  live: TrainLiveDetails;
}

class TrainStatusError extends Error {}

const INITIAL_STATUS: TrainStatusData = {
  delay: 0,
  platform: "...",
  status: "",
  loading: true,
  estimatedArrival: "",
  hide: false,
  matchedByDeparture: false,
  live: {} as TrainLiveDetails,
};

/** Czy godzina przyjazdu („HH:MM”) już minęła – z uwzględnieniem przejazdów przez północ. */
function arrivalPassed(train: { date: string }, arrival: unknown): boolean {
  if (typeof arrival !== "string" || !/^\d{1,2}:\d{2}/.test(arrival)) return false;
  // Odjazd ustawiamy na północ, więc przyjazd liczy się w dniu przejazdu (bez przeskoku na kolejną dobę).
  const at = plannedArrival({ date: train.date, departureTime: "00:00" }, arrival);
  return at !== null && at.getTime() <= Date.now();
}

function errorText(error: unknown): string {
  return error instanceof TrainStatusError ? error.message : "Błąd połączenia";
}

export function useTrainStatus(
  train: {
    id?: string;
    trainNumber: string;
    date: string;
    from: string;
    to: string;
    departureTime: string;
    trainName: string;
    plannedArrival?: string | null;
    /** Wynik już zapisany – wtedy nie nadpisujemy go kolejnymi odpowiedziami. */
    finalRecordedAt?: string | null;
  },
  options: TrainStatusOptions = {}
) {
  const { refreshMs = 0, enabled = true } = options;
  const { supabase, user } = useAuth();
  const userId = user?.id;
  const queryClient = useQueryClient();
  const complete = Boolean(train.trainNumber && train.date && train.from && train.to);
  const statusKey = [
    "train-status",
    train.trainNumber,
    train.trainName,
    train.date,
    train.from,
    train.to,
    train.departureTime,
  ];
  // PKP PLK pytamy wyłącznie w oknie: 3 h przed planowym odjazdem – 3 h po planowym przyjeździe.
  // Przyjazd: zapisany w bazie albo z ostatniej odpowiedzi PKP PLK w pamięci.
  const now = useNow(60_000);
  const knownArrival =
    train.plannedArrival ?? queryClient.getQueryData<TrainStatusData>(statusKey)?.live.plannedArrival ?? null;
  const inWindow = isStatusRelevant({ ...train, plannedArrival: knownArrival }, now);
  const active = enabled && complete && inWindow;

  // TanStack Query: ten sam pociąg w kilku miejscach = jedno zapytanie; odświeżanie co
  // `refreshMs` tylko przy widocznej karcie (refetchIntervalInBackground: false).
  const query = useQuery({
    queryKey: statusKey,
    enabled: active,
    refetchInterval: active && refreshMs > 0 ? refreshMs : false,
    refetchIntervalInBackground: false,
    staleTime: 0,
    queryFn: async ({ signal }): Promise<TrainStatusData> => {
      const params = new URLSearchParams({
        trainNumber: train.trainNumber,
        trainName: train.trainName,
        date: train.date,
        from: train.from,
        to: train.to,
        departureTime: train.departureTime,
      });
      const response = await fetch(`/api/transport/train-status?${params.toString()}`, { signal });
      if (response.status === 429) throw new TrainStatusError("Zbyt wiele zapytań");
      if (!response.ok) throw new TrainStatusError("Błąd połączenia");
      const result = await response.json();
      if (train.id && !train.plannedArrival && typeof result.plannedArrival === "string" && result.plannedArrival) {
        void savePlannedArrival(train.id, result.plannedArrival);
      }
      // Przejazd zakończony: PKP PLK zamyka zdarzenie (hide) albo godzina przyjazdu już minęła.
      // Sama obecność `actualArrival` nie wystarczy – PLK podaje tam także przewidywany przyjazd
      // pociągu będącego w trasie, przez co przejazd kończył się zaraz po odjeździe.
      const finished = Boolean(result.hide) || arrivalPassed(train, result.actualArrival);
      if (train.id && finished && !train.finalRecordedAt) {
        void saveFinalResult(train.id, {
          delay: Number(result.arrivalDelay ?? result.delay ?? 0) || 0,
          status: String(result.status ?? ""),
          arrival: typeof result.actualArrival === "string" ? result.actualArrival : null,
        });
      }
      return {
        delay: result.delay || 0,
        platform: result.platform || "-",
        status: result.status || "",
        loading: false,
        estimatedArrival: result.estimatedArrival || "",
        hide: result.hide || false,
        matchedByDeparture: result.matchedByDeparture === true,
        live: {
          departurePlatform: result.departurePlatform ?? result.platform,
          departureDelay: result.departureDelay ?? (result.status === "W trasie" ? 0 : result.delay),
          actualDeparture: result.actualDeparture,
          departed: result.departed ?? result.status === "W trasie",
          arrivalPlatform: result.arrivalPlatform,
          arrivalDelay: result.arrivalDelay ?? (result.status === "W trasie" ? result.delay : 0),
          plannedArrival: result.plannedArrival,
          actualArrival: result.actualArrival,
          arrivalStation: result.arrivalStation,
        },
      };
    },
  });

  async function savePlannedArrival(id: string, plannedArrival: string) {
    // Przyjazd wyznacza koniec okna odpytywania. Najpierw w pamięci list pociągów (działa także
    // bez kolumny w bazie i przetrwa ponowne uruchomienie dzięki zapisowi pamięci w IndexedDB),
    // potem w bazie.
    const withArrival = (list: TrackedTrain[] | undefined) =>
      list?.map((t) => (t.id === id && !t.plannedArrival ? { ...t, plannedArrival } : t));
    queryClient.setQueriesData<TrackedTrain[]>({ queryKey: ["trains"] }, withArrival);
    queryClient.setQueriesData<TrackedTrain[]>({ queryKey: ["trains-for-date"] }, withArrival);
    await supabase
      .from("user_trains")
      .update({ planned_arrival: plannedArrival })
      .eq("id", id)
      .is("planned_arrival", null);
  }

  /**
   * Zadanie o wniosek o odszkodowanie – zakładane raz, w tym samym miejscu co zapis wyniku przejazdu,
   * i tylko wtedy, gdy to ten zapis faktycznie wszedł do bazy (`.is("final_recorded_at", null)` zwraca
   * wiersz wyłącznie za pierwszym razem). Dzięki temu kolejne odpytania nie mnożą zadań.
   */
  async function addCompensationTask(delayMinutes: number) {
    if (!userId || !qualifiesForCompensation(delayMinutes)) return;
    const { error } = await supabase.from("tasks").insert({
      user_id: userId,
      for_user_id: userId,
      title: compensationTaskTitle(train, delayMinutes),
      due_date: compensationTaskDueDate(train.date),
      status: "pending",
      priority: 3,
    });
    if (error) console.error("[useTrainStatus] zadanie o odszkodowanie:", error.message);
  }

  async function saveFinalResult(id: string, result: { delay: number; status: string; arrival: string | null }) {
    // Najpierw w pamięci list (działa też przed migracją i przetrwa restart dzięki zapisowi w IndexedDB),
    // potem w bazie – zapis jednorazowy, kolejne odpowiedzi już go nie nadpisują.
    const recordedAt = new Date().toISOString();
    const withResult = (list: TrackedTrain[] | undefined) =>
      list?.map((t) =>
        t.id === id && !t.finalRecordedAt
          ? {
              ...t,
              finalDelay: result.delay,
              finalStatus: result.status,
              finalArrival: result.arrival,
              finalRecordedAt: recordedAt,
            }
          : t
      );
    queryClient.setQueriesData<TrackedTrain[]>({ queryKey: ["trains"] }, withResult);
    queryClient.setQueriesData<TrackedTrain[]>({ queryKey: ["trains-for-date"] }, withResult);
    const { data: saved } = await supabase
      .from("user_trains")
      .update({
        final_delay: result.delay,
        final_status: result.status,
        final_arrival: result.arrival,
        final_recorded_at: recordedAt,
      })
      .eq("id", id)
      .is("final_recorded_at", null)
      .select("id");

    if ((saved?.length ?? 0) > 0) await addCompensationTask(result.delay);
  }

  if (!active && !query.data) return { ...INITIAL_STATUS, loading: false };
  if (query.data) {
    // Błąd kolejnego odświeżenia nie kasuje ostatnich danych – zmienia tylko opis stanu.
    if (query.error && !query.data.status) return { ...query.data, status: errorText(query.error) };
    return query.data;
  }
  if (query.error) return { ...INITIAL_STATUS, status: errorText(query.error), loading: false };
  return { ...INITIAL_STATUS, loading: active };
}

/**
 * Status pociągu do planu dnia. Zwraca to samo co useTrainStatus, ale `platform`
 * i `delay` dotyczą stacji wyjazdu do faktycznego odjazdu (z opóźnieniem),
 * a potem stacji przyjazdu. Pełny opis bieżącej stacji jest w `stop`.
 */
export function useTrainPlanStatus(train: Parameters<typeof useTrainStatus>[0], options: TrainStatusOptions = {}) {
  const status = useTrainStatus(train, options);
  const now = useNow(TRAIN_PLAN_TICK_MS);

  const stop = currentTrainStop(train, status.live, now);
  // Peron bierzemy z bieżącego przystanku (odjazd albo przyjazd), a gdy PKP PLK poda go tylko
  // w polu zbiorczym `platform`, sięgamy po nie – inaczej plan dnia pokazywał pusty peron
  // mimo poprawnej odpowiedzi API.
  const platform = stop.platform ?? cleanValue(status.platform) ?? (status.loading ? status.platform : "-");
  return { ...status, delay: stop.delay, platform, stop };
}
