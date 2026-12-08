export default function Loading() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Loading">
      <div className="space-y-2">
        <div className="h-9 w-48 animate-pulse rounded-lg bg-white/[0.06]" />
        <div className="h-4 w-64 animate-pulse rounded bg-white/[0.06]" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 2xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="glass h-[168px] animate-pulse rounded-card" />
        ))}
      </div>
      <div className="glass h-64 animate-pulse rounded-card" />
    </div>
  );
}
