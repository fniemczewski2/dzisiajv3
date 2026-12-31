// __tests__/hooks/usePeopleToContact.test.ts
//
// Briefing: osoby po progu priorytetu, ale tylko z odnotowanym wcześniej kontaktem.

import { describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { usePeople } from "@/hooks/db/usePeople";

const people = [
  { id: "dawno", first_name: "A", last_name: "B", priority: 1, last_contact_date: "2020-01-01T12:00:00Z" },
  { id: "bez-daty", first_name: "A", last_name: "B", priority: 1, last_contact_date: null },
  { id: "bez-przypomnien", first_name: "A", last_name: "B", priority: 0, last_contact_date: "2020-01-01T12:00:00Z" },
];
vi.mock("@/hooks/db/useCrudResource", () => ({
  useCrudResource: () => ({ items: people, loading: false, fetching: false, patch: vi.fn(), remove: vi.fn() }),
}));

describe("getPeopleToContact", () => {
  it("pomija osoby bez daty kontaktu", () => {
    const { result } = renderHook(() => usePeople());
    expect(result.current.getPeopleToContact.map((p) => p.id)).toEqual(["dawno"]);
  });
});
