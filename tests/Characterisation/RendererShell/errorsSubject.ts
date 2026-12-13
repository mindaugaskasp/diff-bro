// The one file that knows where the renderer's error path lives: the store a
// crash lands in, the handlers that feed it, the relaunch after an update
// swapped the bundle, and the locale the window starts in. The suites beside
// it are frozen through the conversion; only these bindings move.
import { vi } from 'vitest'
import type { Pinia } from 'pinia'
import { useErrorStore } from '../../../src/renderer/src/stores/errorStore.js'
import { installErrorHandlers as legacyInstall } from '../../../src/renderer/src/errorHandlers.js'
import { installUpdateRecovery as legacyRecovery } from '../../../src/renderer/src/updateRecovery.js'

export interface ErrorShelf {
  readonly ['visible']: boolean
  readonly lastError: { readonly message: string; readonly when: number } | null
  // Whether it was recorded: false is noise the store chose to drop.
  readonly ['capture']: (reason: unknown, context?: string) => boolean
  readonly dismiss: () => void
}

export const errorShelf = (pinia?: Pinia): ErrorShelf =>
  pinia === undefined ? useErrorStore() : useErrorStore(pinia)

export interface AppConfig {
  config: { errorHandler?: (reason: unknown, instance: unknown, hook: string) => void }
}

export const installErrorHandlers = (app: AppConfig, pinia: Pinia): void => {
  ;(legacyInstall as (app: unknown, pinia: unknown) => void)(app, pinia)
}

export const installUpdateRecovery = (): void => {
  legacyRecovery()
}

// A fresh renderer that starts its catalogue: the locale it lands in.
export async function startingLocale(): Promise<string> {
  vi.resetModules()
  const started = (await import('../../../src/renderer/src/i18n/index.js')) as unknown as {
    i18n: { global: { locale: { ['value']: string } } }
  }
  return started.i18n.global.locale.value
}
