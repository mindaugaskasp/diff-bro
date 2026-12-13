// The one file that knows where the Settings dialog's shell lives: the draft
// that holds its edits until Save, the navigation between its pages, and the
// move of the data folder. The suites beside it are frozen through the
// conversion; only these bindings move.
import { vi } from 'vitest'
import type { ComputedRef, Ref } from 'vue'
import * as draft from '../../../src/renderer/src/composables/useSettingsDraft.js'
import { useSettingsNav as legacyNav } from '../../../src/renderer/src/composables/useSettingsNav.js'
import { useDataDirMove as legacyMove } from '../../../src/renderer/src/composables/useDataDirMove.js'

type Loose = (...given: readonly unknown[]) => unknown
const run = (rule: unknown, ...given: readonly unknown[]): never =>
  (rule as Loose)(...given) as never

export const DRAFTED_KEYS: readonly string[] = draft.DRAFTED_KEYS
export const DRAFTED_SETTINGS: readonly string[] = draft.DRAFTED_SETTINGS

export type Choice = 'save' | 'discard' | 'keep'

export interface SettingsDraft {
  readonly isDirty: ComputedRef<boolean>
  readonly asking: Ref<boolean>
  readonly save: () => void
  readonly requestClose: (after?: (() => void) | null) => void
  readonly answer: (choice: Choice) => void
}

export const useSettingsDraft = (close: () => void): SettingsDraft =>
  run(draft.useSettingsDraft, { close })

export interface NavState {
  readonly page: string
  readonly open: string | null
}

export interface SettingsNav {
  readonly groups: readonly { readonly id: string; readonly pages: readonly { id: string }[] }[]
  readonly nav: Ref<NavState>
  readonly showPage: (id: string) => void
  readonly toggleGroup: (id: string) => void
}

export const useSettingsNav = (): SettingsNav => run(legacyNav)

// The pages a fresh window offers on a machine that reports this platform.
export async function pagesOn(platform: string): Promise<string[]> {
  Object.defineProperty(navigator, 'platform', { value: platform, configurable: true })
  vi.resetModules()
  const fresh = (await import('../../../src/renderer/src/composables/useSettingsNav.js')) as {
    useSettingsNav: () => SettingsNav
  }
  Reflect.deleteProperty(navigator, 'platform')
  return fresh.useSettingsNav().groups.flatMap((group) => group.pages.map((page) => page.id))
}

export interface FolderMove {
  readonly choose: () => Promise<void>
  readonly reset: () => Promise<void>
}

export const useStorageFolderMove = (): FolderMove => run(legacyMove)
