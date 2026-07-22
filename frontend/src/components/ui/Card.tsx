import type { ReactNode } from "react";
import { motion } from "framer-motion";
import type { HTMLMotionProps } from "framer-motion";

import { cx } from "../../lib/cx";

type CardSurface = "glass" | "solid" | "subtle";
type CardPadding = "sm" | "md" | "lg";

interface CardProps extends HTMLMotionProps<"section"> {
  surface?: CardSurface;
  padding?: CardPadding;
  interactive?: boolean;
  children?: ReactNode;
  header?: ReactNode;
  footer?: ReactNode;
}

export function Card({
  surface = "glass",
  padding = "md",
  interactive = false,
  header,
  footer,
  className,
  children,
  ...props
}: CardProps) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      whileHover={interactive ? { y: -3, scale: 1.002 } : undefined}
      className={cx("ui-card", `ui-card-${surface}`, `ui-card-${padding}`, interactive && "ui-card-interactive", className)}
      {...props}
    >
      {header ? <div className="ui-card-header">{header}</div> : null}
      <div className="ui-card-body">{children}</div>
      {footer ? <div className="ui-card-footer">{footer}</div> : null}
    </motion.section>
  );
}
