import type { TabLike } from './DiffTab'

export function isSnippetTab(tab: TabLike): boolean {
  return tab?.kind === 'snippet'
}
