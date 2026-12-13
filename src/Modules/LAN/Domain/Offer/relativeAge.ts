export interface Age {
  // A catalogue key, and the number it takes when it takes one.
  readonly key: string
  readonly count?: number
}

const MINUTE_MS = 60_000

// How long ago something arrived.
export function relativeAge(arrivedAt: number, now: number): Age {
  const minutes = Math.floor(Math.max(0, now - arrivedAt) / MINUTE_MS)
  if (minutes < 1) return { key: 'lan.time.justNow' }
  if (minutes < 60) return { key: 'lan.time.minutes', count: minutes }
  const hours = Math.floor(minutes / 60)
  return hours < 24
    ? { key: 'lan.time.hours', count: hours }
    : { key: 'lan.time.days', count: Math.floor(hours / 24) }
}
