import type { HTMLAttributes } from "react";

import { cx } from "../../lib/cx";

type BadgeVariant = "neutral" | "success" | "warning" | "danger" | "info";

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  dot?: boolean;
}

export function Badge({ variant = "neutral", dot = false, className, children, ...props }: BadgeProps) {
  return (
    <span className={cx("ui-badge", `ui-badge-${variant}`, dot && "ui-badge-dot", className)} {...props}>
      {children}
    </span>
  );
}
