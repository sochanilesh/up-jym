export default function Loading() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Loading">
      <div className="space-y-2">
        <div className="h-9 w-48 animate-pulse rounded-lg bg-surface" />
        <div className="h-4 w-64 animate-pulse rounded bg-surface" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-[118px] animate-pulse rounded-card border border-border bg-surface" />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-card border border-border bg-surface" />
    </div>
  );
}
