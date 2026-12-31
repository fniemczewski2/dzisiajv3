// hooks/db/useMeetingPollBookings.ts
//
// Zapisy uczestników w ankiecie zapisów – odczyt i usuwanie przez sesję organizatora (RLS: tylko właściciel ankiety).
// Klucz zapytania zaczyna się od „meeting-poll-bookings” – lib/queryPersister nie zapisuje go w IndexedDB
// (imiona i e-maile uczestników tylko w pamięci).

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/providers/AuthProvider";
import { useUndoableDelete } from "@/hooks/useUndoableDelete";
import { withoutDeleted } from "@/lib/pendingDeletes";
import { restoreAt } from "@/lib/undo";
import { cols } from "@/lib/db/columns";
import type { MeetingPollBooking } from "@/types/meetingPolls";

const POLL_BOOKINGS_KEY = "meeting-poll-bookings";

export function useMeetingPollBookings(pollId: string) {
  const { user, supabase } = useAuth();
  const deleteWithUndo = useUndoableDelete();
  const queryClient = useQueryClient();
  const key = [POLL_BOOKINGS_KEY, pollId] as const;

  const query = useQuery({
    queryKey: key,
    enabled: Boolean(user),
    queryFn: async (): Promise<MeetingPollBooking[]> => {
      const { data, error } = await supabase
        .from("meeting_poll_bookings")
        .select(cols("meeting_poll_bookings"))
        .eq("poll_id", pollId)
        .order("date", { ascending: true })
        .order("start_time", { ascending: true });
      if (error) throw error;
      return withoutDeleted((data ?? []) as MeetingPollBooking[]);
    },
  });

  const setRows = (change: (rows: MeetingPollBooking[]) => MeetingPollBooking[]) =>
    queryClient.setQueryData<MeetingPollBooking[]>(key, (rows) => change(rows ?? []));

  const deleteBooking = (booking: MeetingPollBooking): Promise<boolean> => {
    const index = (query.data ?? []).findIndex((b) => b.id === booking.id);
    return deleteWithUndo({
      key: booking.id,
      question: `Usunąć zapis osoby ${booking.name}? Miejsce zostanie zwolnione.`,
      done: "Usunięto zapis",
      failed: "Nie udało się usunąć zapisu.",
      hide: () => setRows((rows) => rows.filter((b) => b.id !== booking.id)),
      restore: () => setRows((rows) => restoreAt(rows, index, booking, (b) => b.id === booking.id)),
      job: { kind: "row", table: "meeting_poll_bookings", match: { id: booking.id, poll_id: pollId } },
    });
  };

  return {
    bookings: query.data ?? [],
    loading: query.isLoading,
    error: query.error,
    refetch: () => void query.refetch(),
    deleteBooking,
  };
}
