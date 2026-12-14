export function SkeletonBox({ className = '' }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-[2px] bg-[var(--pd-surface-muted)] ${className}`}
    />
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-8" aria-label="Loading dashboard">
      <div className="space-y-3">
        <SkeletonBox className="h-3.5 w-52" />
        <SkeletonBox className="h-11 w-80 max-w-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="pd-card p-6">
            <SkeletonBox className="mb-4 h-8 w-8" />
            <SkeletonBox className="mb-3 h-3 w-28" />
            <SkeletonBox className="mb-2 h-8 w-24" />
            <SkeletonBox className="h-3 w-32" />
          </div>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <SkeletonBox className="h-80 lg:col-span-2" />
        <SkeletonBox className="h-80" />
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 5 }) {
  return (
    <div className="space-y-2.5" aria-label="Loading list">
      {Array.from({ length: rows }).map((_, i) => (
        <SkeletonBox key={i} className="h-14 w-full" />
      ))}
    </div>
  );
}
