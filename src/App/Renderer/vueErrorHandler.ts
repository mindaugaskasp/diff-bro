import type { AppConfig } from 'vue'
import type { Pinia } from 'pinia'
import { useErrorStore } from './useErrorStore'

// What Vue calls with an error it caught: the error store, with the hook it came from.
export function vueErrorHandler(pinia: Pinia): NonNullable<AppConfig['errorHandler']> {
  const store = useErrorStore(pinia)
  return (reported, _instance, hook): void => {
    store.capture(reported, `vue: ${hook}`)
  }
}
