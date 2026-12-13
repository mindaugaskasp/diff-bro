import { hexOf } from './hexOf'

// Each of the editor's colours, and the token of the theme it is.
const PAINT: Readonly<Record<string, string>> = {
  'editor.background': '--bg',
  'editor.foreground': '--text',
  'editorGutter.background': '--bg',
  'editorLineNumber.foreground': '--text-dim',
  'editorLineNumber.activeForeground': '--text',
  'editorIndentGuide.background': '--border',
  'editorWhitespace.foreground': '--border',
  'editorCursor.foreground': '--text',
  'diffEditor.insertedLineBackground': '--diff-add-line',
  'diffEditor.removedLineBackground': '--diff-del-line',
  'diffEditor.insertedTextBackground': '--diff-add-text',
  'diffEditor.removedTextBackground': '--diff-del-text',
  'diffEditorGutter.insertedLineBackground': '--diff-add-line',
  'diffEditorGutter.removedLineBackground': '--diff-del-line',
  'diffEditorOverview.insertedForeground': '--diff-add-text',
  'diffEditorOverview.removedForeground': '--diff-del-text'
}

export interface EditorTheme {
  readonly ['base']: 'vs' | 'vs-dark'
  readonly ['inherit']: true
  readonly rules: never[]
  readonly colors: Record<string, string>
}

// The theme in the shape the editor defines one by. A stock theme is
// kept beneath it for its syntax rules alone. A colour that cannot be
// read is left out: the editor fails on one it cannot parse.
export function editorThemeOf(
  resolved: Readonly<Record<string, unknown>>,
  isDark: boolean
): EditorTheme {
  const colors = Object.fromEntries(
    Object.entries(PAINT).flatMap(([key, token]) => {
      const hex = hexOf(resolved[token])
      return hex === null ? [] : [[key, hex]]
    })
  )
  return { base: isDark ? 'vs-dark' : 'vs', inherit: true, rules: [], colors }
}
