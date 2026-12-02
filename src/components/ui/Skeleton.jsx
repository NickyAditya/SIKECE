export function CardSkeleton({ count = 4 }) {
  return (
    <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="animate-pulse rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm"
        >
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-brand-surface" />
            <div className="h-4 w-28 rounded bg-brand-surface" />
          </div>
          <div className="mt-4 h-8 w-20 rounded bg-brand-surface" />
          <div className="mt-2 h-3.5 w-36 rounded bg-brand-surface" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 6, cols = 6 }) {
  return (
    <div className="animate-pulse overflow-hidden rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="h-6 w-48 rounded bg-brand-surface" />
        <div className="h-9 w-36 rounded-xl bg-brand-surface" />
      </div>
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, rIdx) => (
          <div
            key={rIdx}
            className="grid gap-3 border-b border-slate-100 py-2.5 last:border-0"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: cols }).map((__, cIdx) => (
              <div key={cIdx} className="h-4 rounded bg-brand-surface" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
