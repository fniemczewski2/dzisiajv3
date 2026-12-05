// __tests__/lib/server/trainNotify.test.ts
//
// Powiadomienia o pociągach: które przejazdy wchodzą do przebiegu crona (co 15 minut) i co trafia
// w treść. Bez danych z PKP PLK nie zawracamy głowy komunikatem na godzinę przed odjazdem.

import { describe, it, expect } from "vitest";
import { leadFor, minutesOfDay, trainNotice, type TrainToCheck } from "@/lib/server/trainNotify";

const train: TrainToCheck = {
  id: "t1",
  user_id: "u1",
  train_number: "3806",
  train_name: "Zefir",
  date: "2026-12-10",
  departure_time: "13:40",
  from_station: "Poznań Główny",
  to_station: "Szczecinek",
};

const at = (time: string) => minutesOfDay(time);

describe("leadFor", () => {
  it("łapie przejazd około godziny i około kwadransa przed odjazdem", () => {
    expect(leadFor(train, at("12:40"))).toBe(60);
    expect(leadFor(train, at("12:45"))).toBe(60);
    expect(leadFor(train, at("13:25"))).toBe(15);
  });

  it("poza oknami nie robi nic", () => {
    expect(leadFor(train, at("11:00"))).toBeNull();
    expect(leadFor(train, at("13:00"))).toBeNull();
    expect(leadFor(train, at("13:39"))).toBeNull();
  });

  it("nieczytelna godzina odjazdu nie wywraca przebiegu", () => {
    expect(leadFor({ ...train, departure_time: "" }, at("12:40"))).toBeNull();
  });
});

describe("trainNotice", () => {
  it("odwołanie ma własny komunikat", () => {
    const notice = trainNotice(train, { delay: 0, platform: "-", status: "Odwołany" }, 60);
    expect(notice?.title).toContain("Odwołany");
    expect(notice?.message).toContain("Poznań Główny - Szczecinek");
  });

  it("podaje peron i opóźnienie", () => {
    const notice = trainNotice(train, { delay: 12, platform: "3", status: "W trasie" }, 60);
    expect(notice?.message).toContain("opóźnienie 12 min");
    expect(notice?.message).toContain("peron 3");
  });

  it("bez peronu i bez opóźnienia nie powiadamia na godzinę przed", () => {
    expect(trainNotice(train, { delay: 0, platform: "-", status: "Nie zaczął" }, 60)).toBeNull();
  });

  it("na kwadrans przed powiadamia nawet bez danych z PKP PLK", () => {
    const notice = trainNotice(train, { delay: 0, platform: "-", status: "Nie zaczął" }, 15);
    expect(notice?.title).toContain("Za 15 min");
  });
});
