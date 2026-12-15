import * as monaco from 'monaco-editor'
import { EDITOR_THEME_TOKENS, editorThemeOf, isDarkTheme } from '../../../Modules/Settings/renderer'
import { MONACO_THEME } from './monacoTheme'

// A probe element, not the root's own style: an unregistered custom
// property comes back as its unevaluated text, a color-mix Monaco cannot
// parse. Set as a colour, it resolves to an rgb().
function resolvedPalette(): Record<string, string> {
  const probe = document.createElement('span')
  probe.style.display = 'none'
  document.body.append(probe)
  try {
    return Object.fromEntries(
      EDITOR_THEME_TOKENS.map((token) => {
        probe.style.color = ''
        probe.style.color = `var(${token})`
        return [token, getComputedStyle(probe).color]
      })
    )
  } finally {
    probe.remove()
  }
}

// Reads the live palette again and tints every Monaco editor. A watcher
// calls it after data-theme is on the document, or the probe reads the
// palette the app is leaving.
export function applyMonacoTheme(theme: string): void {
  const isDark = isDarkTheme(theme)
  try {
    monaco.editor.defineTheme(MONACO_THEME, editorThemeOf(resolvedPalette(), isDark))
    monaco.editor.setTheme(MONACO_THEME)
  } catch {
    // A palette Monaco refuses is not worth the editor: the stock base stays.
    monaco.editor.setTheme(isDark ? 'vs-dark' : 'vs')
  }
}
