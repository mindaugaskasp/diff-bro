const SEARCH_KEYS: Readonly<Record<string, string>> = {
  home: 'savedDiffs.searchIn.home',
  diffs: 'savedDiffs.searchIn.diffs',
  snippets: 'savedDiffs.searchIn.snippets',
  tools: 'savedDiffs.searchIn.tools',
  keys: 'savedDiffs.searchIn.keys'
}

// The search box's placeholder for the sidebar panel on screen.
export function sidebarSearchKey(panel: string): string {
  return SEARCH_KEYS[panel] ?? 'savedDiffs.searchIn.home'
}
