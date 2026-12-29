// components/ui/MentionAutocomplete.tsx
//
// Podpowiedzi przy wpisywaniu @ (osoby), ! (zadania), $ (rachunki) i # (wydarzenia) w polach z atrybutem
// `data-mentions`. Jeden egzemplarz na aplikację (pages/_app.tsx) słucha zdarzeń dokumentu, więc formularze
// potrzebują tylko atrybutu. Klawiatura: strzałki, Enter lub Tab (wybór), Escape (zamknięcie).

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "@/providers/AuthProvider";
import { useLatestRef } from "@/hooks/useLatestRef";
import { suggestMentions, type MentionSuggestion } from "@/lib/mentionTargets";
import { applySuggestion, findTrigger, type MentionTrigger } from "@/lib/mentionTrigger";
import { SIGIL_OF } from "@/lib/mentions";

type Field = HTMLTextAreaElement | HTMLInputElement;

const DEBOUNCE_MS = 150;
const LIST_ID = "mention-suggestions";
const LIST_MAX_HEIGHT = 240;
const ARIA = ["aria-controls", "aria-autocomplete", "aria-activedescendant"] as const;

const KIND_NAME = { person: "Osoby", task: "Zadania", bill: "Rachunki", event: "Wydarzenia" } as const;

interface Session {
  field: Field;
  trigger: MentionTrigger;
}

const mentionField = (target: EventTarget | null): Field | null =>
  (target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement) && target.dataset.mentions !== undefined
    ? target
    : null;

/** Ustawia wartość tak, żeby React zobaczył zmianę (onChange pola kontrolowanego). */
function writeValue(field: Field, value: string, caret: number) {
  const prototype = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototype, "value")?.set?.call(field, value);
  field.dispatchEvent(new Event("input", { bubbles: true }));
  field.setSelectionRange(caret, caret);
}

/**
 * Miejsce listy liczone względem widocznego obszaru (visualViewport): klawiatura ekranowa nie zmienia
 * `innerHeight`, więc lista „pod polem” mogłaby trafić za klawiaturę.
 */
function listPosition(field: Field) {
  const rect = field.getBoundingClientRect();
  const viewport = globalThis.visualViewport;
  const top = viewport?.offsetTop ?? 0;
  const below = top + (viewport?.height ?? globalThis.innerHeight) - rect.bottom - 8;
  const above = rect.top - top - 8;
  const width = Math.min(Math.max(rect.width, 220), 360);
  return below >= LIST_MAX_HEIGHT || below >= above
    ? { left: rect.left, width, top: rect.bottom + 4, maxHeight: Math.min(LIST_MAX_HEIGHT, below) }
    : {
        left: rect.left,
        width,
        bottom: globalThis.innerHeight - rect.top + 4,
        maxHeight: Math.min(LIST_MAX_HEIGHT, above),
      };
}

/** Ponowny render po przewinięciu, otwarciu klawiatury lub zmianie rozmiaru, dopóki lista jest widoczna. */
function useReposition(active: boolean) {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!active) return;
    const update = () => setTick((tick) => tick + 1);
    const viewport = globalThis.visualViewport;
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    globalThis.addEventListener("scroll", update, true);
    return () => {
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
      globalThis.removeEventListener("scroll", update, true);
    };
  }, [active]);
}

export default function MentionAutocomplete() {
  const { supabase, user } = useAuth();
  const [session, setSession] = useState<Session | null>(null);
  const [items, setItems] = useState<MentionSuggestion[]>([]);
  const [active, setActive] = useState(-1);
  const open = session !== null && items.length > 0;
  const stateRef = useLatestRef({ session, items, active });
  useReposition(open);

  const close = useCallback(() => {
    setSession(null);
    setItems([]);
    setActive(-1);
  }, []);

  const choose = useCallback(
    (index: number) => {
      const { session: current, items: list } = stateRef.current;
      const item = list[index];
      if (!current || !item) return;
      const { field, trigger } = current;
      const next = applySuggestion(field.value, trigger, field.selectionStart ?? field.value.length, item.token);
      writeValue(field, next.value, next.caret);
      close();
    },
    [close, stateRef]
  );

  useEffect(() => {
    if (!user) return;

    const onInput = (event: Event) => {
      const field = mentionField(event.target);
      if (!field) return;
      const trigger = findTrigger(field.value, field.selectionStart ?? field.value.length);
      if (trigger) setSession({ field, trigger });
      else close();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      const { session: current, items: list, active: index } = stateRef.current;
      if (!current || event.target !== current.field || list.length === 0 || event.isComposing) return;
      if (event.key === "ArrowDown") setActive((index + 1) % list.length);
      else if (event.key === "ArrowUp") setActive(index <= 0 ? list.length - 1 : index - 1);
      else if (event.key === "Escape") close();
      else if ((event.key === "Enter" || event.key === "Tab") && index >= 0 && !event.shiftKey) choose(index);
      else return;
      event.preventDefault();
      event.stopPropagation();
    };

    const onFocusOut = (event: FocusEvent) => {
      if (event.target === stateRef.current.session?.field) close();
    };

    document.addEventListener("input", onInput);
    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("input", onInput);
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, [user, close, choose, stateRef]);

  const kind = session?.trigger.kind;
  const query = session?.trigger.query;

  useEffect(() => {
    if (!kind || query === undefined) return;
    let stale = false;
    const timer = setTimeout(() => {
      suggestMentions(supabase, kind, query)
        .then((found) => {
          if (stale) return;
          setItems(found);
          // Sam znak (np. „!” na końcu zdania): Enter zostaje zwykłym Enterem, dopóki nie użyjesz strzałek.
          setActive(query ? 0 : -1);
        })
        .catch(() => {
          if (!stale) setItems([]);
        });
    }, DEBOUNCE_MS);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [supabase, kind, query]);

  const field = session?.field;
  useEffect(() => {
    if (!field || !open) return;
    field.setAttribute("aria-controls", LIST_ID);
    field.setAttribute("aria-autocomplete", "list");
    if (active >= 0) field.setAttribute("aria-activedescendant", `${LIST_ID}-${active}`);
    return () => ARIA.forEach((name) => field.removeAttribute(name));
  }, [field, open, active]);

  if (!session || !open) {
    return <output className="sr-only" />;
  }

  return createPortal(
    <>
      <output className="sr-only">{`Podpowiedzi: ${items.length}. Strzałki wybierają, Enter wstawia.`}</output>
      {/* oxlint-disable jsx-a11y/prefer-tag-over-role -- natywne select/datalist nie działają przy polu tekstowym */}
      <div
        id={LIST_ID}
        role="listbox"
        aria-label={KIND_NAME[session.trigger.kind]}
        style={{ position: "fixed", ...listPosition(session.field) }}
        className="z-100 overflow-y-auto rounded-xl border border-line bg-card p-1 shadow-lg"
      >
        {items.map((item, index) => (
          <div
            key={item.token}
            id={`${LIST_ID}-${index}`}
            role="option"
            tabIndex={-1}
            aria-selected={index === active}
            // preventDefault: pole nie traci fokusu przed wyborem.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => choose(index)}
            onKeyDown={(e) => {
              if (e.key === "Enter") choose(index);
            }}
            className={`cursor-pointer truncate rounded-lg px-3 py-2 text-sm text-text ${
              index === active ? "bg-surface-hover" : ""
            }`}
          >
            <span aria-hidden="true" className="mr-1 text-primary">
              {SIGIL_OF[session.trigger.kind]}
            </span>
            {item.label}
          </div>
        ))}
      </div>
      {/* oxlint-enable jsx-a11y/prefer-tag-over-role */}
    </>,
    session.field.closest("dialog") ?? document.body
  );
}
