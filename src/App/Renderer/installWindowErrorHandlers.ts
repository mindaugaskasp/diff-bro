import type { Pinia } from 'pinia'
import { useErrorStore } from './useErrorStore'

// The window's uncaught errors and rejections, into the error store: a crash
// lands in the local log and raises the report dialog.
export function installWindowErrorHandlers(pinia: Pinia): void {
  const store = useErrorStore(pinia)
  window.addEventListener('error', (event) => {
    const thrown: unknown = event.error
    if (thrown) store.capture(thrown, 'window.error')
    else if (event.message) store.capture(event.message, 'window.error')
  })
  window.addEventListener('unhandledrejection', (event) => {
    const reason: unknown = event.reason
    if (store.capture(reason, 'unhandledrejection') === 'ignored') event.preventDefault()
  })
}
