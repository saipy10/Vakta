import React from "react";
import { clsx } from "clsx";

interface PaperCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "ivory" | "kraft" | "layered";
  padding?: "xs" | "sm" | "md" | "lg";
}

export function PaperCard({
  variant = "ivory",
  padding = "md",
  className,
  children,
  ...props
}: PaperCardProps) {
  const variantClass =
    variant === "kraft"
      ? "paper-card-kraft"
      : variant === "layered"
      ? "paper-card-layered"
      : "paper-card";

  const padClass =
    padding === "xs"
      ? "p-1"
      : padding === "sm"
      ? "p-3 sm:p-4"
      : padding === "lg"
      ? "p-5 sm:p-8"
      : "p-4 sm:p-6";

  return (
    <div className={clsx(variantClass, padClass, className)} {...props}>
      {children}
    </div>
  );
}
