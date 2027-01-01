// __tests__/lib/notificationLinks.test.ts

import { describe, it, expect } from "vitest";
import { eventLink, recurringBillsLink, taskLink } from "@/shared/notificationLinks";
import { pushUrl } from "@/shared/sharedNotifyRules";

describe("adresy z powiadomień", () => {
  it("wskazują konkretny wpis", () => {
    expect(taskLink(12)).toBe("/tasks?focus=12");
    expect(eventLink("e1", "2027-01-05T10:00:00+00")).toBe("/calendar?day=2027-01-05&focus=e1");
    expect(eventLink("e1", null)).toBe("/calendar");
    expect(recurringBillsLink(["a"])).toBe("/bills/recurring?focus=a");
    expect(recurringBillsLink(["a", "b"])).toBe("/bills/recurring");
  });

  it("dla udostępnionej listy prowadzą do tej listy", () => {
    const row = { id: "l1", user_id: "u", shared_with_id: "v", name: "Dom", elements: [] };
    expect(pushUrl("list_item", row)).toBe("/notes/shopping?focus=l1");
  });
});
