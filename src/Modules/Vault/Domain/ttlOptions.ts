// How long a saved diff may be kept for, as the save dialog offers it. A week
// is the ceiling for a kept and a sealed diff both.
export const TTL_OPTIONS: readonly { readonly label: string; readonly hours: number }[] = [
  { label: '1 hour', hours: 1 },
  { label: '8 hours', hours: 8 },
  { label: '24 hours', hours: 24 },
  { label: '2 days', hours: 48 },
  { label: '3 days', hours: 72 },
  { label: '1 week', hours: 168 }
]
