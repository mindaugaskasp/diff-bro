// The one file that knows where the renderer's error path lives: the store a
// crash lands in, the handlers that feed it, the relaunch after an update
// swapped the bundle, and the locale the window starts in. The suites beside
// it are frozen through the conversion; only these bindings move.
import { vi } from 'vitest'
import type { Pinia } from 'pinia'
import { useErrorStore } from '../../../src/App/RendererProcess/ErrorLog/useErrorStore'
import { vueErrorHandler } from '../../../src/App/RendererProcess/ErrorLog/vueErrorHandler'
import { installWindowErrorHandlers } from '../../../src/App/RendererProcess/ErrorLog/installWindowErrorHandlers'
import { installUpdateRecovery as ownRecovery } from '../../../src/App/RendererProcess/BundleUpdate/installUpdateRecovery'

export interface ErrorShelf {
  readonly ['visible']: boolean
  readonly lastError: { readonly message: string; readonly when: number } | null
  // Whether it was recorded: false is noise the store chose to drop.
  readonly ['capture']: (reason: unknown, context?: string) => boolean
  readonly dismiss: () => void
}

// The store answers 'recorded' or 'ignored'; the suite asks whether it recorded.
export const errorShelf = (pinia?: Pinia): ErrorShelf => {
  const store = pinia === undefined ? useErrorStore() : useErrorStore(pinia)
  return {
    get ['visible'](): boolean {
      return store.visible
    },
    get lastError(): ErrorShelf['lastError'] {
      return store.lastError
    },
    ['capture']: (reason, context) =>
      (context === undefined ? store.capture(reason) : store.capture(reason, context)) ===
      'recorded',
    dismiss: (): void => {
      store.dismiss()
    }
  }
}

export interface AppConfig {
  config: { errorHandler?: (reason: unknown, instance: unknown, hook: string) => void }
}

// The window's entry sets Vue's handler on the app it owns, then installs the window's.
export const installErrorHandlers = (app: AppConfig, pinia: Pinia): void => {
  Reflect.set(app.config, 'errorHandler', vueErrorHandler(pinia))
  installWindowErrorHandlers(pinia)
}

export const installUpdateRecovery = (): void => {
  ownRecovery()
}

// A fresh renderer that starts its catalogue: the locale it lands in.
export async function startingLocale(): Promise<string> {
  vi.resetModules()
  const started = await import('../../../src/App/RendererProcess/Locale/appI18n')
  return started.appI18n.global.locale.value
}
