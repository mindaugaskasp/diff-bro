import type { Review } from '../../../Modules/Claude/renderer'

function fieldOf(found: unknown, name: string): unknown {
  return typeof found === 'object' && found !== null ? Reflect.get(found, name) : undefined
}

const idOf = (found: unknown): string | null =>
  typeof found === 'string' && found !== '' ? found : null

// The tab on screen, as the bar over a proposal needs it. A snippet tab is
// saved once its snippet has an id; a comparison once it has a library entry.
export function reviewOf(tab: unknown): Review {
  const isSnippet = fieldOf(tab, 'kind') === 'snippet'
  const savedId = isSnippet ? fieldOf(fieldOf(tab, 'snippet'), 'id') : fieldOf(tab, 'entryId')
  return { tabId: idOf(fieldOf(tab, 'id')), isSnippet, savedId: idOf(savedId) }
}
