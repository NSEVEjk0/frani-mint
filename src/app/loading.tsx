export default function Loading() {
  return (
    <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
      <div className="h-3 w-32 animate-pulse rounded-full bg-secondary" />
      <div className="mt-5 h-14 w-2/3 animate-pulse rounded-2xl bg-secondary" />
      <div className="mt-4 h-4 w-1/2 animate-pulse rounded-full bg-secondary/80" />
      <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="surface overflow-hidden">
            <div className="aspect-square animate-pulse bg-secondary" />
            <div className="space-y-3 p-5">
              <div className="h-3 w-1/3 animate-pulse rounded bg-secondary" />
              <div className="h-6 w-2/3 animate-pulse rounded bg-secondary" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-secondary" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
