// The one file that knows where the launcher's composables live: its
// keys, its rows and where the selection rests, the sheet that writes a
// snippet, the copy that hands one over and hides the card, and the
// launcher that ties them together. The suite beside it is frozen
// through the conversion; only these bindings move.
import { type Ref, ref } from 'vue'
import { detectSnippetLanguage } from '../../../src/App/RendererProcess/Snippets/detectSnippetLanguage'
import { convertRows } from '../../../src/Modules/QuickLook/Domain/convertRows'
import { isUnreadableLibrary } from '../../../src/Modules/QuickLook/Domain/isUnreadableLibrary'
import { snippetRows } from '../../../src/Modules/QuickLook/Domain/snippetRows'
import { useComposeSheet } from '../../../src/Modules/QuickLook/Renderer/useComposeSheet'
import { useLauncherHandoff } from '../../../src/Modules/QuickLook/Renderer/useLauncherHandoff'
import { useLauncherRows } from '../../../src/Modules/QuickLook/Renderer/useLauncherRows'
import { effectiveLanguage, isSecret, languageOf } from '../../../src/Modules/Snippets/renderer'
import { offeredTool } from '../../../src/App/RendererProcess/QuickLook/launcherPorts'
import { storedSetting } from '../../../src/App/RendererProcess/Persistence/storedSetting'
import { storedText } from '../../../src/App/RendererProcess/Persistence/storedText'
import { createTranslator } from '../../../src/Shared/I18n/createTranslator'
import { useRowKeys } from '../../../src/Shared/Ui/Keyboard/useRowKeys'

type Row = Readonly<Record<string, unknown>>

// ── the keys ─────────────────────────────────────────────────────────────────

export interface KeyPress {
  key: string
  preventDefault: () => void
  ['metaKey']?: boolean
  ['ctrlKey']?: boolean
  ['altKey']?: boolean
  ['shiftKey']?: boolean
  target?: unknown
}

export interface KeyWiring {
  count: () => number
  selected: { ['value']: number }
  onChoose: (index: number) => void
  onDismiss: () => void
  onCopy?: (index: number) => void
  onOpen?: (index: number) => void
  onNew?: () => void
  // Whether → or ← was taken: true where it did something.
  hasExpanded?: () => boolean
  hasCollapsed?: () => boolean
  isSelectable?: (index: number) => boolean
}

export const launcherKeys = (wiring: KeyWiring): { onKeydown: (pressed: KeyPress) => void } => {
  const { onKeydown } = useRowKeys(wiring)
  return {
    onKeydown: (pressed): void => {
      onKeydown(pressed as never)
    }
  }
}

// ── the rows ─────────────────────────────────────────────────────────────────

export interface LauncherRows {
  results: Ref<Row[]>
  current: Ref<Row | null>
  isToolsOpen: Ref<boolean>
  isLibraryOpen: Ref<boolean>
  toggleFold: (fold: 'tools' | 'library') => void
  land: (index: number) => void
  reset: () => void
}

// The rows of a library, with the tools last used as the main window
// stored them, and whether the stored library reads as one.
const recentTools = (): readonly string[] => {
  const ids: unknown = storedSetting('recentTools')
  return Array.isArray(ids) ? (ids as string[]) : []
}

export const launcherRows = (
  library: { entries: readonly object[] },
  query: Ref<string>,
  selected: Ref<number>
): LauncherRows => {
  const translate = createTranslator('en')
  return useLauncherRows(
    {
      snippetRows: () => snippetRows(library.entries as never[], { languageOf, isSecret }),
      toolRows: () => convertRows({ translate, toolOf: offeredTool }),
      recentTools,
      isLibraryUnreadable: () => isUnreadableLibrary(storedText('snippets'))
    },
    query,
    selected
  ) as unknown as LauncherRows
}

// ── the sheet ────────────────────────────────────────────────────────────────

export interface Library {
  create: (draft: object) => Promise<string | null>
  update: (id: string, changes: object) => Promise<unknown>
  load?: (id: string) => Promise<string | null>
}

export interface ComposeSheet {
  isComposing: Ref<boolean>
  isEditing: Ref<boolean>
  editingId: Ref<string | null>
  isDirty: Ref<boolean>
  name: Ref<string>
  body: Ref<string>
  language: Ref<string>
  resolvedLanguage: Ref<string>
  isSaving: Ref<boolean>
  canSave: Ref<boolean>
  canEdit: Ref<boolean>
  open: (snippet?: object) => void
  cancel: () => void
  save: () => Promise<string | null>
  editCurrent: () => Promise<void>
}

export const composeSheet = (
  library: Library,
  wiring: { current?: Ref<Row | null>; onSaved?: (name: string) => void } = {}
): ComposeSheet =>
  useComposeSheet({
    library: {
      create: library.create,
      update: library.update,
      load: library.load ?? (async (): Promise<null> => Promise.resolve(null))
    },
    languages: { detect: detectSnippetLanguage, resolve: effectiveLanguage },
    current: (wiring.current ?? ref(null)) as never,
    ...(wiring.onSaved ? { onSaved: wiring.onSaved } : {})
  })

// ── the hand-off ─────────────────────────────────────────────────────────────

export interface Handoff {
  isClosing: Ref<boolean>
  copyCue: Ref<{ name: string } | 'refused' | null>
  isCopied: Ref<boolean>
  copiedIndex: Ref<number>
  copy: (index: number) => Promise<void>
  take: (text: string, name: string) => Promise<void>
  clearCue: () => void
  animateOut: () => void
  reset: () => void
}

// Main, as the window reaches it while a copy is under way.
const main = (): {
  copyText: (text: string) => Promise<{ ok: boolean }>
  quickLookHide: () => void
} => Reflect.get(window, 'api')

export const handoff = (
  library: { load: (id: string) => Promise<string | null> },
  results: { ['value']: readonly Row[] }
): Handoff =>
  useLauncherHandoff(
    {
      load: library.load,
      copyText: async (text) => main().copyText(text),
      hide: (): void => {
        main().quickLookHide()
      }
    },
    results as never
  )
