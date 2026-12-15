import { isBlank } from '../Tab/isBlank'
import { MAX_TABS } from '../Capacity/maxTabs'
import { SESSION_VERSION } from './sessionVersion'
import { snapshotOf } from './snapshotOf'
import type { StoredTab } from './StoredTab'

const fieldOf = (held: unknown, name: string): unknown =>
  typeof held === 'object' && held !== null ? Reflect.get(held, name) : undefined

const textOf = (held: unknown): string => (typeof held === 'string' ? held : '')

function snippetTabOf(raw: unknown): StoredTab | null {
  const snippetId = textOf(fieldOf(raw, 'snippetId'))
  if (snippetId === '') return null
  return { kind: 'snippet', snippetId, active: fieldOf(raw, 'active') === true }
}

function storedTabOf(raw: unknown): StoredTab | null {
  if (fieldOf(raw, 'kind') === 'snippet') return snippetTabOf(raw)
  const snapshot = snapshotOf(fieldOf(raw, 'snapshot'))
  if (!snapshot || isBlank({ snapshot })) return null
  const entryId = textOf(fieldOf(raw, 'entryId'))
  return {
    customTitle: textOf(fieldOf(raw, 'customTitle')),
    entryId: entryId === '' ? null : entryId,
    diffSaved: fieldOf(raw, 'diffSaved') === true,
    active: fieldOf(raw, 'active') === true,
    snapshot
  }
}

function parsedOf(text: unknown): unknown {
  try {
    return JSON.parse(typeof text === 'string' ? text : '')
  } catch {
    return null
  }
}

// A session as it was opened, read back. What is not known, is damaged or
// is past the most tabs a window holds is nothing, or is dropped: never
// half a session.
export function sessionOf(text: unknown): { tabs: StoredTab[] } | null {
  const parsed = parsedOf(text)
  const stored: unknown = fieldOf(parsed, 'tabs')
  if (fieldOf(parsed, 'version') !== SESSION_VERSION || !Array.isArray(stored)) return null
  const tabs = stored.flatMap((raw: unknown) => storedTabOf(raw) ?? []).slice(0, MAX_TABS)
  return tabs.length > 0 ? { tabs } : null
}
