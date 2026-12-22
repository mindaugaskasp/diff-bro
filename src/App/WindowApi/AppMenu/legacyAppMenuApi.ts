import type { MenuView } from '../../../Modules/AppMenu/Contract/MenuViewSchema'
import type { ModuleApi } from '../composePreload'

type SendSync = (name: string, request: unknown) => unknown

export interface LegacyAppMenuApi {
  // Asked once, while the window waits, so the title carries it from the start.
  readonly appVersion: string
  readonly toggleDevTools: () => Promise<void>
  readonly ['isPackaged']: () => Promise<boolean>
  readonly quit: () => Promise<void>
  readonly reportIssue: (title?: unknown) => Promise<void>
  readonly setLocale: (locale: unknown) => Promise<void>
  readonly noteMenuView: (view: MenuView) => Promise<void>
}

const versionOf = (answer: unknown): string => {
  const version: unknown =
    typeof answer === 'object' && answer !== null ? Reflect.get(answer, 'value') : undefined
  return typeof version === 'string' ? version : ''
}

// The app's channels under the names and shapes the legacy menus still use.
// Each goes when its caller converts.
export function legacyAppMenuApi(modules: ModuleApi, sendSync: SendSync): LegacyAppMenuApi {
  return {
    appVersion: versionOf(sendSync('app:version', {})),
    toggleDevTools: async (): Promise<void> => {
      await modules.toggleDevTools({})
    },
    ['isPackaged']: async (): Promise<boolean> => {
      const answer = await modules.isPackaged({})
      return !answer.ok || answer.value
    },
    quit: async (): Promise<void> => {
      await modules.quit({})
    },
    // No URL crosses from here: an error message for the prefilled title, which main anonymises.
    reportIssue: async (title): Promise<void> => {
      await modules.reportIssue({ title })
    },
    setLocale: async (locale): Promise<void> => {
      await modules.setLocale(locale)
    },
    noteMenuView: async (view): Promise<void> => {
      await modules.noteMenuView(view)
    }
  }
}
