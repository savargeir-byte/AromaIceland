export default function Loading() {
  return (
    <div className="container-page py-16" aria-busy="true" aria-live="polite">
      <div className="h-10 w-64 animate-pulse rounded-full bg-ink-800" />
      <ul className="mt-12 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <li key={i}>
            <div className="aspect-[4/5] animate-pulse rounded-[var(--radius-card)] bg-ink-800" />
            <div className="mt-4 h-4 w-2/3 animate-pulse rounded-full bg-ink-800" />
            <div className="mt-2 h-3 w-1/3 animate-pulse rounded-full bg-ink-800" />
          </li>
        ))}
      </ul>
    </div>
  );
}
