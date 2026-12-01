/** Shown the moment a signed-in page is clicked, while its data loads (app/<route>/loading.tsx). */
export function PageLoading({ label }: { label: string }) {
  return (
    <div role="status" aria-live="polite" className="space-y-6">
      <p className="flex items-center gap-2 text-sm font-semibold text-brand">
        <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-brand/25 border-t-brand" aria-hidden />
        {label}
      </p>
      <div className="h-40 animate-pulse rounded-3xl bg-surface-2" aria-hidden />
      <div className="grid gap-4 sm:grid-cols-2" aria-hidden>
        <div className="h-48 animate-pulse rounded-2xl bg-surface-2" />
        <div className="h-48 animate-pulse rounded-2xl bg-surface-2" />
      </div>
    </div>
  );
}
