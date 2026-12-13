/** A thin progress meter with an accessible value. */
export function Progress({ value, label }: { value: number; label: string }) {
  const pct = Math.round(Math.min(Math.max(value, 0), 1) * 100);
  return (
    <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={label} className="h-2 w-full rounded-full bg-jade-soft">
      <div className="h-full rounded-full bg-jade" style={{ width: `${pct}%` }} />
    </div>
  );
}
