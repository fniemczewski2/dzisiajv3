// components/ui/buttons/formButtons.tsx

import React from "react";
import { PlusCircleIcon, X, Save, Loader2 } from "lucide-react";

export interface ButtonProps {
  onClick?: () => void;
  loading?: boolean;
  disabled?: boolean;
  small?: boolean;
  /** Dostępna nazwa, gdy przycisk dotyczy konkretnego elementu (np. „Dodaj do Zadań: …”). */
  ariaLabel?: string;
}

interface AddButtonProps extends ButtonProps {
  /** Na małym ekranie wygląda jak `small`, od `sm` – jak pełny przycisk (jeden element w DOM). */
  compactOnMobile?: boolean;
  ref?: React.Ref<HTMLButtonElement>;
  ariaExpanded?: boolean;
  ariaControls?: string;
}

export const AddButton = ({
  onClick,
  loading,
  disabled,
  small = false,
  ariaLabel,
  compactOnMobile = false,
  ref,
  ariaExpanded,
  ariaControls,
}: Readonly<AddButtonProps>) => {
  let size = small ? "my-auto min-h-11 min-w-11 p-2" : "min-h-11 px-4 py-2";
  let iconSize = small ? "h-4 w-4" : "h-5 w-5";
  if (compactOnMobile) {
    size = "min-h-11 min-w-11 p-2 sm:px-4";
    iconSize = "h-4 w-4 sm:h-5 sm:w-5";
  }
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      disabled={loading || disabled}
      className={`${size} flex items-center justify-center gap-2 rounded-lg bg-secondary font-medium text-white transition-colors hover:bg-secondary-hover disabled:cursor-not-allowed disabled:opacity-50`}
      aria-label={ariaLabel ?? "Dodaj"}
      aria-expanded={ariaExpanded}
      aria-controls={ariaControls}
    >
      {compactOnMobile ? <span className="hidden sm:inline">Dodaj</span> : !small && "Dodaj"}
      <PlusCircleIcon className={iconSize} aria-hidden="true" />
    </button>
  );
};

const AddAnotherButton = ({ onClick, loading, disabled, small = false }: Readonly<ButtonProps>) => (
  <button
    type="button"
    onClick={onClick}
    disabled={loading || disabled}
    className={`${small ? "my-auto min-h-11 min-w-11 p-2" : "min-h-11 px-4 py-2"} flex w-full items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface font-medium text-text-secondary transition-colors hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-50 md:flex-1`}
    aria-label="Dodaj kolejny"
  >
    Następny
    <PlusCircleIcon className={`${small ? "h-4 w-4" : "h-5 w-5"}`} aria-hidden="true" />
  </button>
);

export const CloseButton = ({ onClick, loading, disabled, small = false }: Readonly<ButtonProps>) => (
  <button
    type="button"
    onClick={onClick}
    disabled={loading || disabled}
    className={`${small ? "my-auto min-h-11 min-w-11 p-2" : "min-h-11 px-4 py-2"} flex w-full items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface font-medium text-text-secondary transition-colors hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-50 md:flex-1`}
    aria-label="Zamknij"
  >
    {!small && "Zamknij"}
    <X className={`${small ? "h-4 w-4" : "h-5 w-5"}`} aria-hidden="true" />
  </button>
);

interface SaveButtonProps extends Omit<ButtonProps, "onClick"> {
  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
}

export const SaveButton = ({ onClick, loading, disabled, small = false, ariaLabel }: Readonly<SaveButtonProps>) => (
  <button
    type="submit"
    onClick={onClick}
    disabled={loading || disabled}
    className={`dzisiaj-save-btn ${small ? "my-auto min-h-11 min-w-11 p-2" : "min-h-11 w-full px-4 py-2"} flex items-center justify-center gap-2 rounded-lg border border-transparent bg-secondary font-medium text-white transition-colors hover:bg-secondary-hover disabled:cursor-not-allowed disabled:opacity-50 md:flex-1`}
    aria-label={ariaLabel ?? "Zapisz"}
  >
    {!small && "Zapisz"}
    {loading ? (
      <Loader2 className={`${small ? "h-4 w-4" : "h-5 w-5"} animate-spin`} />
    ) : (
      <Save className={`${small ? "h-4 w-4" : "h-5 w-5"}`} aria-hidden="true" />
    )}
  </button>
);

export const CancelButton = ({ onClick, loading, disabled, small = false }: Readonly<ButtonProps>) => (
  <button
    type="button"
    onClick={onClick}
    disabled={loading || disabled}
    className={`${small ? "my-auto min-h-11 min-w-11 p-2" : "min-h-11 px-4 py-2"} flex w-full items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface font-medium text-text-secondary transition-colors hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-50 md:flex-1`}
    aria-label="Anuluj"
  >
    {!small && "Anuluj"}
    <X className={`${small ? "h-4 w-4" : "h-5 w-5"}`} aria-hidden="true" />
  </button>
);

export interface FormButtonsProps {
  onClickSave?: () => void;
  onClickClose?: () => void;
  loading?: boolean;
  disabled?: boolean;
  small?: boolean;
  addMany?: boolean;
  onAddAnother?: () => void;
}

/**
 * Pierwsze niepoprawne pole formularza dostaje fokus i komunikat przeglądarki. <form> sprawdza to sam przy wysyłaniu;
 * formularze edycji w kartach nie są elementem <form>, więc oznaczają zakres klasą `form-card` albo `data-form`.
 */
function reportInvalidField(button: Element): boolean {
  const scope = button.closest("form, .form-card, [data-form]");
  const invalid = scope?.querySelector<HTMLInputElement>(":is(input, select, textarea):invalid");
  invalid?.reportValidity();
  return Boolean(invalid);
}

export const FormButtons = ({
  onClickSave,
  onClickClose,
  loading,
  disabled,
  small = false,
  addMany = false,
  onAddAnother,
}: Readonly<FormButtonsProps>) => (
  <div
    className={`${small ? "" : "flex-col border-t border-line pt-4 md:flex-row"} flex items-center gap-2 md:justify-end`}
  >
    {addMany ? (
      <AddAnotherButton onClick={onAddAnother} disabled={loading || disabled} small={small} />
    ) : (
      <SaveButton
        onClick={
          onClickSave &&
          ((event) => {
            if (!reportInvalidField(event.currentTarget)) onClickSave();
          })
        }
        loading={loading}
        disabled={disabled}
        small={small}
      />
    )}
    {/* `disabled` dotyczy tylko zapisu (np. niepoprawny formularz) – zamknięcie
        formularza musi być zawsze możliwe, blokujemy je jedynie w trakcie zapisu. */}
    <CloseButton onClick={onClickClose} loading={loading} small={small} />
  </div>
);
