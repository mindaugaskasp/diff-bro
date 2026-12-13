// The one file that knows where six small rules live: a size in words,
// whether a hint clears what is typed, how wide the history panel may
// be, how a language indents, the editor's colours from the theme, and
// the shortcuts the app advertises. The suite beside it is frozen
// through the conversion; only these bindings move.
import { buildMenus } from '../../../src/renderer/src/menus.js'
import { byteSize as legacyByteSize } from '../../../src/renderer/src/utils/byteSize.js'
import { hintFits as legacyHintFits } from '../../../src/renderer/src/utils/fieldHint.js'
import * as history from '../../../src/renderer/src/utils/historyWidth.js'
import { indentStyleFor as legacyIndent } from '../../../src/renderer/src/utils/indentStyle.js'
import * as editorTheme from '../../../src/renderer/src/utils/monacoTheme.js'
import { SHORTCUT_GROUPS } from '../../../src/renderer/src/utils/shortcuts.js'

type Loose = (...given: readonly unknown[]) => unknown
const run = (rule: unknown, ...given: readonly unknown[]): never =>
  (rule as Loose)(...given) as never

export const byteSize = (bytes: unknown): string => run(legacyByteSize, bytes)

export const isHintClear = (measured: {
  typedWidth: number
  hintWidth: number
  fieldWidth: number
  inset: number
  gap: number
}): boolean => run(legacyHintFits, measured)

export const HISTORY_WIDTH: number = history.HISTORY_W
export const HISTORY_MIN: number = history.HISTORY_MIN
export const clampHistoryWidth = (width: unknown, space: number): number =>
  run(history.clampHistoryWidth, width, space)
// The width the panel was left at, from what is stored of it.
export const historyWidthOf = (stored: string | null): number =>
  run(history.readHistoryWidth, stored)

export const indentStyleFor = (language: string): { ['insertSpaces']: boolean; tabSize: number } =>
  run(legacyIndent, language)

export interface EditorTheme {
  ['base']: string
  ['inherit']: boolean
  rules: unknown[]
  colors: Record<string, string>
}

export const EDITOR_THEME_TOKENS = editorTheme.MONACO_TOKENS as readonly string[]
export const editorThemeOf = (resolved: Record<string, unknown>, isDark: boolean): EditorTheme =>
  run(editorTheme.monacoThemeData, resolved, { dark: isDark })

export interface ShortcutGroup {
  readonly id: string
  readonly labelKey: string
  readonly items: readonly { readonly keys: string; readonly labelKey: string }[]
}

// The modifier of this platform, as the labels write it.
export const MOD = navigator.platform.toUpperCase().includes('MAC') ? 'Cmd' : 'Ctrl'
export const shortcutGroups = (): readonly ShortcutGroup[] => SHORTCUT_GROUPS

interface MenuEntry {
  keys?: string
  label?: string
  items?: MenuEntry[]
  children?: MenuEntry[]
}

function collect(entries: readonly MenuEntry[] | undefined, seen: [string, string][]): void {
  for (const entry of entries ?? []) {
    if (entry.keys !== undefined) seen.push([entry.keys, entry.label ?? ''])
    collect(entry.items ?? entry.children, seen)
  }
}

// Every key a menu of the app binds, with the label that binds it.
export function menuKeys(): [string, string][] {
  Reflect.set(
    window,
    'api',
    new Proxy(
      { appVersion: '0.0.0-test' },
      {
        get: (held, name): unknown =>
          (Reflect.get(held, name) as unknown) ?? ((): void => undefined)
      }
    )
  )
  const seen: [string, string][] = []
  collect(
    run(buildMenus, () => undefined),
    seen
  )
  return seen
}
