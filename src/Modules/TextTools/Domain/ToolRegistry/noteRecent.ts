import { MAX_RECENT_TOOLS } from './maxRecentTools'
import type { StoredIds } from './StoredIds'
import { toolById } from './toolById'

export function noteRecent(ids: StoredIds, id: string): string[] {
  const earlier = ids ?? []
  const noted = toolById(id) ? [id, ...earlier.filter((other) => other !== id)] : earlier
  return noted.slice(0, MAX_RECENT_TOOLS)
}
