import type { Listing } from './Listing'
import type { QuickLookRow } from './QuickLookRow'

const NOTICES = {
  empty: 'quickLook.noSnippetsYet',
  unreadable: 'quickLook.libraryUnreadable'
} as const

const CREATE: QuickLookRow = { kind: 'create', id: '__create__', name: '' }

// A library that could not be read offers no way to write one over it.
export function startRows(listing: Listing): QuickLookRow[] {
  const isUnreadable = listing.isLibraryUnreadable === true
  const notice = isUnreadable ? 'unreadable' : 'empty'
  return [
    { kind: 'notice', id: notice, nameKey: NOTICES[notice] },
    ...(isUnreadable ? [] : [CREATE]),
    ...(listing.matchedTools.length > 0
      ? [{ kind: 'label' as const, id: 'tools', nameKey: 'quickLook.toolsHeader' }]
      : []),
    ...listing.matchedTools
  ]
}
