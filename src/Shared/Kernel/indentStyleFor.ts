const TWO_SPACES = new Set([
  'yaml',
  'json',
  'javascript',
  'typescript',
  'html',
  'xml',
  'css',
  'mermaid'
])
const TABS = new Set(['go'])

interface IndentStyle {
  readonly ['insertSpaces']: boolean
  readonly tabSize: number
}

// The custom of each language. Code that is indented already keeps its
// own: the editor detects that.
export function indentStyleFor(language: string): IndentStyle {
  if (TABS.has(language)) return { insertSpaces: false, tabSize: 4 }
  return { insertSpaces: true, tabSize: TWO_SPACES.has(language) ? 2 : 4 }
}
