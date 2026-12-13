// __tests__/lib/meetingLinks.test.ts

import { describe, it, expect } from "vitest";
import { eventMeetingLink, findMeetingLinks, meetingPlace, meetingProvider } from "@/lib/meetingLinks";

describe("meetingProvider", () => {
  it("rozpoznaje Teams, Meet, Zoom, Webex", () => {
    expect(meetingProvider("https://teams.microsoft.com/l/meetup-join/x")).toBe("Microsoft Teams");
    expect(meetingProvider("https://meet.google.com/abc-defg-hij")).toBe("Google Meet");
    expect(meetingProvider("https://us02web.zoom.us/j/123")).toBe("Zoom");
    expect(meetingProvider("https://firma.webex.com/meet/jan")).toBe("Webex");
  });

  it("inny adres i tekst nie są spotkaniem", () => {
    expect(meetingProvider("https://example.com/zoom.us")).toBeNull();
    expect(meetingProvider("sala 3")).toBeNull();
  });
});

describe("findMeetingLinks", () => {
  it("wyciąga linki z tekstu i obcina znaki interpunkcyjne na końcu", () => {
    const links = findMeetingLinks("Dołącz: https://meet.google.com/abc-defg-hij, do zobaczenia.");
    expect(links).toEqual([{ url: "https://meet.google.com/abc-defg-hij", provider: "Google Meet" }]);
  });

  it("nie powtarza tego samego adresu z kilku pól", () => {
    const links = findMeetingLinks("https://zoom.us/j/1", "spotkanie https://zoom.us/j/1");
    expect(links).toHaveLength(1);
  });

  it("zachowuje kolejność wystąpienia", () => {
    const links = findMeetingLinks("https://zoom.us/j/1 https://meet.google.com/a-b-c");
    expect(links.map((l) => l.provider)).toEqual(["Zoom", "Google Meet"]);
  });
});

describe("meetingPlace", () => {
  const links = [{ url: "https://teams.microsoft.com/l/meetup-join/x", provider: "Microsoft Teams" }];

  it("opis miejsca od organizatora zostaje bez zmian", () => {
    expect(meetingPlace("Sala 3", links)).toBe("Sala 3");
    expect(meetingPlace("Microsoft Teams Meeting", links)).toBe("Microsoft Teams Meeting");
  });

  it("miejsce będące samym linkiem zamienia się w nazwę dostawcy", () => {
    expect(meetingPlace("https://teams.microsoft.com/l/meetup-join/x?token=1", links)).toBe("Microsoft Teams");
  });

  it("brak miejsca: nazwa dostawcy z pierwszego linku", () => {
    expect(meetingPlace("", links)).toBe("Microsoft Teams");
    expect(meetingPlace(null, [])).toBe("");
  });

  it("miejsce będące linkiem spoza listy zostaje adresem", () => {
    expect(meetingPlace("https://example.com/sala", [])).toBe("https://example.com/sala");
  });
});

describe("eventMeetingLink", () => {
  it("szuka najpierw w miejscu, potem w opisie", () => {
    expect(eventMeetingLink({ place: "Microsoft Teams", description: "https://zoom.us/j/9" })?.provider).toBe("Zoom");
    expect(
      eventMeetingLink({ place: "https://meet.google.com/a-b-c", description: "https://zoom.us/j/9" })?.provider
    ).toBe("Google Meet");
  });

  it("wydarzenie bez linku daje null", () => {
    expect(eventMeetingLink({ place: "Sala 3", description: "notatki" })).toBeNull();
  });
});
