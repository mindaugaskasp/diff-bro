// The one file that knows where the launcher window's logic lives: what
// choosing a row does, what opens in the main window, a summons, and who
// holds the keyboard. The suite beside it is frozen through the
// conversion; only these bindings move.
import { createPinia, setActivePinia } from 'pinia'
import type { Ref } from 'vue'
import { launcherPortsOf } from '../../../src/App/RendererProcess/QuickLook/launcherPorts'
import { useLauncher } from '../../../src/Modules/QuickLook/Renderer/useLauncher'
import { useLauncherFocus } from '../../../src/Modules/QuickLook/Renderer/useLauncherFocus'

export interface FakeLibrary {
  entries: Record<string, unknown>[]
  reload: () => void
  load: (id: string) => Promise<string | null>
  create: (draft: object) => Promise<string | null>
  update: (id: string, changes: object) => Promise<unknown>
}

type Row = Readonly<Record<string, unknown>>

export interface Launcher {
  query: Ref<string>
  selected: Ref<number>
  results: Ref<Row[]>
  current: Ref<Row | null>
  isToolsOpen: Ref<boolean>
  isLibraryOpen: Ref<boolean>
  isCopied: Ref<boolean>
  isClosing: Ref<boolean>
  copyCue: Ref<{ name: string } | 'refused' | null>
  copiedIndex: Ref<number>
  isDraftKept: Ref<boolean>
  card: {
    size: Ref<{ kind: 'bare' | 'fit' | 'full'; rows?: number }>
    isCompact: Ref<boolean>
    showFull: () => void
    collapse: () => void
  }
  convertTool: Ref<{ id: string; name: string; panel: string; groupKey: string } | null>
  lastTool: Ref<{ id: string; name: string; panel: string; groupKey: string } | null>
  compose: {
    isComposing: Ref<boolean>
    isDirty: Ref<boolean>
    name: Ref<string>
    body: Ref<string>
    language: Ref<string>
    editingId: Ref<string | null>
  }
  choose: (row: number) => void
  open: (row: number) => void
  openFromSheet: () => Promise<void>
  copy: (row: number) => Promise<void>
  take: (text: string, name: string) => Promise<void>
  keepAsSnippet: (content: string, language: string) => void
  dismiss: () => void
  refresh: () => void
  exitConvert: () => void
  onKeydown: (pressed: object) => void
}

// A launcher over a library, as a summons finds it.
export function launcherOver(library: FakeLibrary): Launcher {
  setActivePinia(createPinia())
  return useLauncher(launcherPortsOf(library as never)) as unknown as Launcher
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
  useLauncherFocus(watched)
