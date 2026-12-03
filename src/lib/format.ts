const asDate = (iso: string) => new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);

export function formatDate(iso: string): string {
  return asDate(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/** "3 Dec" for lists already grouped by year. */
export function formatShortDate(iso: string): string {
  return asDate(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

export function isoDate(iso: string): string {
  return asDate(iso).toISOString().slice(0, 10);
}
