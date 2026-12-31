/** Format a stored ISO date string for display; falls back to the raw value. */
export function formatEventDate(date: string): string {
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString("en-US", {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
    // Date-only strings parse as UTC midnight; format in UTC so the
    // displayed day never shifts with the viewer's timezone.
    timeZone: "UTC",
  });
}

export function formatEventDateLong(date: string): string {
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** Today's date as YYYY-MM-DD (UTC), for upcoming/past comparisons. */
export function todayIso(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}
