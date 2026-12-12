type SkeletonProps = {
  className: string;
};

export const Skeleton = ({ className }: SkeletonProps) => (
  <div
    className={`rounded-md bg-[#f1f1f1] ${className}`}
    aria-hidden="true"
  />
);

export const SkeletonMetricGrid = () => (
  <div
    className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 xl:grid-cols-4"
    role="status"
    aria-label="Loading dashboard statistics"
  >
    {Array.from({ length: 4 }).map((_, index) => (
      <div
        key={index}
        className="rounded-xl border border-(--border) bg-(--white) p-5 sm:p-6"
      >
        <Skeleton className="h-3 w-24" />
        <Skeleton className="mt-5 h-8 w-20" />
        <Skeleton className="mt-3 h-3 w-32" />
      </div>
    ))}
  </div>
);

export const SkeletonTable = ({ rows = 6, columns = 5 }: { rows?: number; columns?: number }) => (
  <div
    className="overflow-hidden rounded-xl border border-(--border) bg-(--white)"
    role="status"
    aria-label="Loading table"
  >
    <div className="grid border-b border-(--border) px-5 py-4" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {Array.from({ length: columns }).map((_, index) => (
        <Skeleton key={index} className="h-3 w-16" />
      ))}
    </div>
    {Array.from({ length: rows }).map((_, rowIndex) => (
      <div
        key={rowIndex}
        className="grid items-center border-b border-(--border) px-5 py-5 last:border-b-0"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: columns }).map((_, columnIndex) => (
          <Skeleton
            key={columnIndex}
            className={`h-4 ${columnIndex === 0 ? "w-24" : "w-20"}`}
          />
        ))}
      </div>
    ))}
  </div>
);

export const SkeletonForm = () => (
  <div
    className="rounded-xl border border-(--border) bg-(--white) p-5 sm:p-8"
    role="status"
    aria-label="Loading form"
  >
    <div className="grid gap-6 sm:grid-cols-2">
      {Array.from({ length: 8 }).map((_, index) => (
        <div key={index}>
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-3 h-11 w-full" />
        </div>
      ))}
    </div>
  </div>
);

export const AdminShellSkeleton = () => (
  <div className="min-h-dvh bg-white text-(--black)" role="status" aria-label="Loading admin dashboard">
    <aside className="fixed inset-y-0 left-0 hidden w-67.5 bg-(--navy) lg:block" />
    <div className="min-h-dvh lg:pl-67.5">
      <header className="flex h-19 items-center justify-between border-b border-(--border) bg-(--white) px-5 sm:px-8">
        <div>
          <Skeleton className="h-3 w-32" />
          <Skeleton className="mt-2 h-4 w-44" />
        </div>
        <Skeleton className="size-10 rounded-full" />
      </header>
      <main className="space-y-6 p-5 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <Skeleton className="h-3 w-28" />
            <Skeleton className="mt-3 h-8 w-56" />
            <Skeleton className="mt-3 h-4 w-64" />
          </div>
          <Skeleton className="h-11 w-28" />
        </div>
        <SkeletonMetricGrid />
        <div className="grid gap-6 xl:grid-cols-3">
          <div className="xl:col-span-2">
            <SkeletonTable rows={5} columns={5} />
          </div>
          <SkeletonTable rows={5} columns={1} />
        </div>
      </main>
    </div>
  </div>
);
