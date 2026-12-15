import { bridgeFunction } from '../WindowApi/bridgeFunction'
import type { ErrorRecord } from './ErrorRecord'

export function logQuietly(record: ErrorRecord): void {
  try {
    bridgeFunction('logError')?.(record)
  } catch {
    // A log that fails must not throw back into the error path.
  }
}
