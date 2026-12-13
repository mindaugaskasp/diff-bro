import { MAX_RECENT_TOOLS } from './maxRecentTools'
import type { StoredIds } from './StoredIds'
import type { Tool } from './Tool'
import { toolById } from './toolById'

export function recentTools(ids: StoredIds, limit = MAX_RECENT_TOOLS): Tool[] {
  return [...new Set(ids ?? [])].flatMap((id) => toolById(id) ?? []).slice(0, limit)
}
