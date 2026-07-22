import type { ReactNode } from "react";
import { motion } from "framer-motion";
import type { HTMLMotionProps } from "framer-motion";

import { cx } from "../../lib/cx";

type ButtonVariant = "primary" | "ghost" | "gradient";
type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps extends HTMLMotionProps<"button"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children?: ReactNode;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
  fullWidth?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  children,
  leadingIcon,
  trailingIcon,
  fullWidth = false,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <motion.button
      whileHover={{ y: -1 }}
      whileTap={{ scale: 0.985 }}
      className={cx("ui-button", `ui-button-${variant}`, `ui-button-${size}`, fullWidth && "ui-button-block", className)}
      type={type}
      {...props}
    >
      {leadingIcon ? <span className="ui-button-icon">{leadingIcon}</span> : null}
      <span>{children}</span>
      {trailingIcon ? <span className="ui-button-icon">{trailingIcon}</span> : null}
    </motion.button>
  );
}
