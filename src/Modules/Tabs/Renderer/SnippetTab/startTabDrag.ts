import { tabContents } from './tabContents'

interface Drag {
  preventDefault: () => void
  readonly ['dataTransfer']: { ['setData']: (type: string, held: string) => void } | null
}

// The drag of a snippet tab carries its id and none of its text, and a
// secret one, or one not mounted, is not dragged at all.
export function startTabDrag(...[drag, tabId, type]: [Drag, string, string]): void {
  if (tabContents.snippetSource(tabId)) drag.dataTransfer?.setData(type, tabId)
  else drag.preventDefault()
}
