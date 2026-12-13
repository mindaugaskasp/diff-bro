// The one file that knows where the Settings dialog's shell lives: the draft
// that holds its edits until Save, the navigation between its pages, and the
// move of the data folder. The suites beside it are frozen through the
// conversion; only these bindings move.
import { vi } from 'vitest'
import type { ComputedRef, Ref } from 'vue'
import { DRAFTED_KEYS as OWN_KEYS } from '../../../src/App/RendererProcess/Settings/draftedKeys'
import { DRAFTED_SETTINGS as OWN_SETTINGS } from '../../../src/App/RendererProcess/Settings/draftedSettings'
import { useSettingsDraft as ownDraft } from '../../../src/App/RendererProcess/Settings/useSettingsDraft'
import { useSettingsNav as ownNav } from '../../../src/App/RendererProcess/Settings/useSettingsNav'
import { useStorageFolderMove as ownMove } from '../../../src/App/RendererProcess/Vault/useStorageFolderMove'

export const DRAFTED_KEYS: readonly string[] = OWN_KEYS
export const DRAFTED_SETTINGS: readonly string[] = OWN_SETTINGS

type Choice = 'save' | 'discard' | 'keep'

export interface SettingsDraft {
  readonly isDirty: ComputedRef<boolean>
  readonly asking: Ref<boolean>
  readonly save: () => void
  readonly requestClose: (after?: (() => void) | null) => void
  readonly answer: (choice: Choice) => void
}

export const useSettingsDraft = (close: () => void): SettingsDraft => ownDraft({ close })

interface NavState {
  readonly page: string
  readonly open: string | null
}

export interface SettingsNav {
  readonly groups: readonly { readonly id: string; readonly pages: readonly { id: string }[] }[]
  readonly nav: Ref<NavState>
  readonly showPage: (id: string) => void
  readonly toggleGroup: (id: string) => void
}

export const useSettingsNav = (): SettingsNav => ownNav()

// The pages a fresh window offers on a machine that reports this platform.
export async function pagesOn(platform: string): Promise<string[]> {
  Object.defineProperty(navigator, 'platform', { value: platform, configurable: true })
  vi.resetModules()
  const fresh = await import('../../../src/App/RendererProcess/Settings/useSettingsNav')
  Reflect.deleteProperty(navigator, 'platform')
  return fresh.useSettingsNav().groups.flatMap((group) => group.pages.map((page) => page.id))
}

export interface FolderMove {
  readonly choose: () => Promise<void>
  readonly reset: () => Promise<void>
}

export const useStorageFolderMove = (): FolderMove => ownMove()
