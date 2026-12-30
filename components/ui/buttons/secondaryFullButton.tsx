// components/ui/buttons/secondaryFullButton.tsx

import React from "react";
import { cva } from "class-variance-authority";
import { Loader2, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

const secondaryFullButton = cva(
  "font-semibold px-4 py-2 w-full flex flex-1 justify-center items-center gap-2 rounded-lg border transition-colors disabled:opacity-60 disabled:cursor-not-allowed",
  {
    variants: {
      variant: {
        default: "bg-surface hover:bg-surface-hover text-text-secondary border-line ",
        danger: "bg-surface hover:bg-surface-hover text-danger border-line ",
      },
    },
    defaultVariants: { variant: "default" },
  }
);

interface SecondaryFullButtonProps {
  onClick?: () => void;
  disabled?: boolean;
  ariaBusy?: boolean;
  variant?: "default" | "danger";
  Icon: LucideIcon;
  children: React.ReactNode;
  className?: string;
}
export const SecondaryFullButton = ({
  onClick,
  disabled = false,
  ariaBusy,
  variant = "default",
  Icon,
  children,
  className,
}: Readonly<SecondaryFullButtonProps>) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-busy={ariaBusy}
    className={cn(secondaryFullButton({ variant }), className)}
  >
    <span>{children}</span>
    {ariaBusy ? (
      <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
    ) : (
      <Icon className="h-5 w-5" aria-hidden="true" />
    )}
  </button>
);
