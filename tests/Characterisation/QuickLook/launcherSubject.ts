// The one file that knows where the launcher window's logic lives: what
// choosing a row does, what opens in the main window, a summons, and who
// holds the keyboard. The suite beside it is frozen through the
// conversion; only these bindings move.
import { createPinia, setActivePinia } from 'pinia'
import type { Ref } from 'vue'
import { vi } from 'vitest'
import { useLauncherFocus } from '../../../src/renderer/src/composables/useLauncherFocus.js'

export interface FakeLibrary {
  entries: Record<string, unknown>[]
  reload: () => void
  load: (id: string) => Promise<string | null>
  create: (draft: object) => Promise<string | null>
  update: (id: string, changes: object) => Promise<unknown>
}

const held: { library: FakeLibrary | null } = { library: null }
vi.mock('../../../src/App/Renderer/useSnippetStore', () => ({
  useSnippetStore: (): FakeLibrary | null => held.library
}))

const { useQuickLook } = await import('../../../src/renderer/src/composables/useQuickLook.js')

type Row = Readonly<Record<string, unknown>>

export interface Launcher {
  query: Ref<string>
  selected: Ref<number>
  results: Ref<Row[]>
  current: Ref<Row | null>
  isToolsOpen: Ref<boolean>
  isCopied: Ref<boolean>
  isClosing: Ref<boolean>
  copiedName: Ref<string>
  convertTool: Ref<{ id: string; name: string; panel: string } | null>
  lastTool: Ref<{ id: string; name: string; panel: string } | null>
  compose: {
    isComposing: Ref<boolean>
    isDirty: Ref<boolean>
    name: Ref<string>
    body: Ref<string>
    editingId: Ref<string | null>
  }
  choose: (row: number) => void
  open: (row: number) => void
  openFromSheet: () => Promise<void>
  copy: (row: number) => Promise<void>
  dismiss: () => void
  refresh: () => void
  exitConvert: () => void
  onKeydown: (pressed: object) => void
}

// A launcher over a library, as a summons finds it.
export function launcherOver(library: FakeLibrary): Launcher {
  setActivePinia(createPinia())
  held.library = library
  const legacy = useQuickLook() as unknown as Record<string, unknown> & {
    compose: Record<string, unknown>
  }
  return {
    ...(legacy as unknown as Launcher),
    isToolsOpen: legacy['toolsOpen'] as Ref<boolean>,
    isCopied: legacy['copied'] as Ref<boolean>,
    isClosing: legacy['closing'] as Ref<boolean>,
    compose: {
      ...(legacy.compose as unknown as Launcher['compose'])
    }
  }
}

// ── who holds the keyboard ───────────────────────────────────────────────────

export interface SearchBand {
  focus: () => void
  reclaim: () => void
}

export const launcherFocus = (watched: {
  input: Ref<SearchBand | null>
  composeEl: Ref<{ focus: () => void } | null>
  isComposing: Ref<boolean>
  convertTool: Ref<object | null>
}): { focusInput: () => void; reclaimKeyboard: (clicked: { target: unknown }) => void } =>
  useLauncherFocus({
    input: watched.input,
    composeEl: watched.composeEl,
    composing: watched.isComposing,
    convertTool: watched.convertTool
  }) as never
