// components/movies/MovieSharePanel.tsx
//
// Udostępnianie listy filmów (zawsze całej) – panel w Ustawieniach.

import React from "react";
import SharePanel from "../sharing/SharePanel";
import type { OwnSharing, ShareSubject } from "@/types/shares";

const WHOLE_LIST: ShareSubject[] = [{ scope: "all", target: "", label: "Cała lista" }];

export default function MovieSharePanel(props: Readonly<OwnSharing>) {
  return (
    <SharePanel
      {...props}
      title="Udostępnianie filmów i seriali"
      className="form-card mb-4 max-w-3xl"
      description="Wybrana osoba widzi tytuły i to, co zostało obejrzane, ale niczego nie zmieni. Notatki, postęp seriali i daty obejrzenia są ukryte."
      subjects={WHOLE_LIST}
    />
  );
}
