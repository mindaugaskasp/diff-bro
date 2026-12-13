// The one file that knows where the launcher's composables live: its
// keys, its rows and where the selection rests, the sheet that writes a
// snippet, the copy that hands one over and hides the card, and the
// launcher that ties them together. The suite beside it is frozen
// through the conversion; only these bindings move.
import type { Ref } from 'vue'
import { useQuickLookCompose } from '../../../src/renderer/src/composables/useQuickLookCompose.js'
import { useQuickLookHandoff } from '../../../src/renderer/src/composables/useQuickLookHandoff.js'
import { useQuickLookKeys } from '../../../src/renderer/src/composables/useQuickLookKeys.js'
import { useQuickLookResults } from '../../../src/renderer/src/composables/useQuickLookResults.js'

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
  const { hasExpanded, hasCollapsed, ...rest } = wiring
  return useQuickLookKeys({
    ...rest,
    ...(hasExpanded ? { onExpand: hasExpanded } : {}),
    ...(hasCollapsed ? { onCollapse: hasCollapsed } : {})
  }) as never
}

// ── the rows ─────────────────────────────────────────────────────────────────

export interface LauncherRows {
  results: Ref<Row[]>
  current: Ref<Row | null>
  isToolsOpen: Ref<boolean>
  toggleTools: () => void
  land: (index: number) => void
  reset: () => void
}

// The rows of a library, with the tools last used as the main window
// stored them.
export const launcherRows = (
  library: { entries: readonly object[] },
  query: Ref<string>,
  selected: Ref<number>
): LauncherRows => {
  const legacy = useQuickLookResults({
    snippets: library,
    query,
    selected
  } as never) as unknown as Omit<LauncherRows, 'isToolsOpen'> & { toolsOpen: Ref<boolean> }
  return { ...legacy, isToolsOpen: legacy.toolsOpen }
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
): ComposeSheet => {
  const legacy = useQuickLookCompose({
    snippets: library,
    ...wiring
  } as never) as unknown as Record<string, unknown>
  return {
    ...(legacy as unknown as ComposeSheet),
    isComposing: legacy['composing'] as Ref<boolean>,
    isEditing: legacy['editing'] as Ref<boolean>,
    isDirty: legacy['dirty'] as Ref<boolean>,
    isSaving: legacy['saving'] as Ref<boolean>
  }
}

// ── the hand-off ─────────────────────────────────────────────────────────────

export interface Handoff {
  isClosing: Ref<boolean>
  isCopied: Ref<boolean>
  copiedName: Ref<string>
  copiedIndex: Ref<number>
  copy: (index: number) => Promise<void>
  confirmLine: (name: string) => void
  animateOut: () => void
  reset: () => void
}

export const handoff = (
  library: { load: (id: string) => Promise<string | null> },
  results: { ['value']: readonly Row[] }
): Handoff => {
  const legacy = useQuickLookHandoff({ snippets: library, results } as never) as unknown as Record<
    string,
    unknown
  >
  return {
    ...(legacy as unknown as Handoff),
    isClosing: legacy['closing'] as Ref<boolean>,
    isCopied: legacy['copied'] as Ref<boolean>
  }
}
