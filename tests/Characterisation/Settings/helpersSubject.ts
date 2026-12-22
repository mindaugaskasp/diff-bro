// The one file that knows where six small rules live: a size in words,
// whether a hint clears what is typed, how wide the history panel may
// be, how a language indents, the editor's colours from the theme, and
// the shortcuts the app advertises. The suite beside it is frozen
// through the conversion; only these bindings move.
import { buildMenus } from '../../../src/App/RendererProcess/AppMenu/buildMenus'
import { byteSize as legacyByteSize } from '../../../src/Modules/Settings/Domain/Backup/byteSize'
import { editorThemeOf as ownThemeOf } from '../../../src/Modules/Settings/Domain/Theme/editorThemeOf'
import { EDITOR_THEME_TOKENS as OWN_TOKENS } from '../../../src/Modules/Settings/Domain/Theme/editorThemeTokens'
import { shortcutGroups as ownGroups } from '../../../src/Modules/Settings/Domain/Shortcut/shortcutGroups'
import { clampHistoryWidth as ownClamp } from '../../../src/Modules/Snippets/Domain/History/clampHistoryWidth'
import { HISTORY_MIN_WIDTH } from '../../../src/Modules/Snippets/Domain/History/historyMinWidth'
import { HISTORY_WIDTH as OWN_WIDTH } from '../../../src/Modules/Snippets/Domain/History/historyWidth'
import { historyWidthOf as ownWidthOf } from '../../../src/Modules/Snippets/Domain/History/historyWidthOf'
import { indentStyleFor as legacyIndent } from '../../../src/Shared/Kernel/indentStyleFor'
import { isHintClear as legacyHintFits } from '../../../src/Shared/Kernel/isHintClear'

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

export const HISTORY_WIDTH: number = OWN_WIDTH
export const HISTORY_MIN: number = HISTORY_MIN_WIDTH
export const clampHistoryWidth = (width: unknown, space: number): number =>
  run(ownClamp, width, space)
// The width the panel was left at, from what is stored of it.
export const historyWidthOf = (stored: string | null): number => run(ownWidthOf, stored)

export const indentStyleFor = (language: string): { ['insertSpaces']: boolean; tabSize: number } =>
  run(legacyIndent, language)

export interface EditorTheme {
  ['base']: string
  ['inherit']: boolean
  rules: unknown[]
  colors: Record<string, string>
}

export const EDITOR_THEME_TOKENS = OWN_TOKENS as readonly string[]
export const editorThemeOf = (resolved: Record<string, unknown>, isDark: boolean): EditorTheme =>
  run(ownThemeOf, resolved, isDark)

export interface ShortcutGroup {
  readonly id: string
  readonly labelKey: string
  readonly items: readonly { readonly keys: string; readonly labelKey: string }[]
}

// The modifier of this platform, as the labels write it.
export const MOD = navigator.platform.toUpperCase().includes('MAC') ? 'Cmd' : 'Ctrl'
export const shortcutGroups = (): readonly ShortcutGroup[] => ownGroups(MOD)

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

const QUICK_LOOK_KEYS = 'Ctrl+Alt+Space'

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
    run(buildMenus, () => undefined, {
      isSidebarHidden: false,
      isDarkGround: false,
      quickLookKeys: QUICK_LOOK_KEYS
    }),
    seen
  )
  // The Quick Look-up row shows its keys; the system-wide shortcut binds them, not a menu.
  return seen.filter(([keys]) => keys !== QUICK_LOOK_KEYS)
}
