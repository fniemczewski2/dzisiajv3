// components/transport/TicketQrModal.tsx
//
// Okno z kodem QR biletu – wspólne dla karty w „Pociągach” i kafelka na planie dnia.
// Rysujemy kod z treści zapisanej przy imporcie (user_trains.qr_payload); samego dokumentu
// z danymi pasażera nie przechowujemy.

import React, { useId } from "react";
import Modal from "../ui/Modal";
import TicketCode from "../ui/TicketCode";

interface Props {
  open: boolean;
  onClose: () => void;
  /** Treść kodu z biletu. */
  payload: string;
  /** Format kodu – bilety kolejowe mają Aztec, nie QR. */
  format?: "aztec" | "qrcode" | null;
  /** Nagłówek okna: numer pociągu i data. */
  title: string;
}

export default function TicketQrModal({ open, onClose, payload, format, title }: Readonly<Props>) {
  const titleId = useId();
  return (
    <Modal open={open} onClose={onClose} labelledBy={titleId} className="max-w-xs">
      <h3 id={titleId} className="mb-3 text-center text-base font-bold text-text">
        {title}
      </h3>
      <div className="flex justify-center">
        <TicketCode value={payload} size={240} format={format} />
      </div>
    </Modal>
  );
}
