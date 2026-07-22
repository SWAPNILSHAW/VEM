import { Card, Skeleton } from "./ui";

interface PageSkeletonProps {
  title?: string;
  cards?: number;
}

export function PageSkeleton({ title = "Loading workspace", cards = 3 }: PageSkeletonProps) {
  return (
    <div className="page-stack">
      <div className="page-skeleton-head">
        <Skeleton width={132} height={12} />
        <Skeleton width="48%" height={36} />
        <Skeleton width="62%" height={16} />
      </div>
      <div className="page-skeleton-grid">
        {Array.from({ length: cards }).map((_, index) => (
          <Card key={`${title}-${index}`} surface="glass" padding="lg">
            <div className="page-skeleton-card">
              <Skeleton width="28%" height={12} />
              <Skeleton width="70%" height={26} />
              <Skeleton width="100%" height={14} />
              <Skeleton width="92%" height={14} />
              <Skeleton width="56%" height={14} />
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
