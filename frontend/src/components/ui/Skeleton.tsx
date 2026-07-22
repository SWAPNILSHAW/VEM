import type { HTMLAttributes } from "react";

import { cx } from "../../lib/cx";

interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  width?: number | string;
  height?: number | string;
  circle?: boolean;
}

export function Skeleton({ width, height, circle = false, className, style, ...props }: SkeletonProps) {
  return (
    <div
      className={cx("ui-skeleton", circle && "ui-skeleton-circle", className)}
      style={{ width, height, ...style }}
      {...props}
    />
  );
}
