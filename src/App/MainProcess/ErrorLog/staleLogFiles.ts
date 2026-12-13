import { isLogFileName } from './isLogFileName'

// The logs to delete: all but the latest few days. A name's sort is its
// date's.
export function staleLogFiles(names: readonly unknown[], keepDays = 7): string[] {
  const logs = names.filter(isLogFileName).toSorted()
  return logs.length <= keepDays ? [] : logs.slice(0, logs.length - keepDays)
}
