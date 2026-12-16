import type { JSHandle, Page } from '@playwright/test'

// The store is found by its Pinia id, so the shape a caller names is the one that id registered.
export function piniaStore<TStore>(page: Page, id: string): Promise<JSHandle<TStore>> {
  return page.evaluateHandle((storeId: string): TStore => {
    const isStore = (candidate: unknown): candidate is TStore =>
      typeof candidate === 'object' &&
      candidate !== null &&
      Reflect.get(candidate, '$id') === storeId
    const stores = ['__vue_app__', 'config', 'globalProperties', '$pinia', '_s'].reduce<unknown>(
      (node, key) =>
        typeof node === 'object' && node !== null ? Reflect.get(node, key) : undefined,
      document.querySelector('#app')
    )
    const store: unknown = stores instanceof Map ? stores.get(storeId) : undefined
    if (!isStore(store)) throw new Error(`no Pinia store '${storeId}'`)
    return store
  }, id)
}

// window.api, which the preload exposes; awaited like the original call, so its IPC lands first.
export function callApi(page: Page, method: string, ...args: unknown[]): Promise<unknown> {
  return page.evaluate(
    ({ name, params }): unknown => {
      const api: unknown = Reflect.get(globalThis, 'api')
      const target: unknown =
        typeof api === 'object' && api !== null ? Reflect.get(api, name) : null
      if (typeof target !== 'function') throw new Error(`window.api has no ${name}`)
      return Reflect.apply(target, api, params)
    },
    { name: method, params: args }
  )
}

export function readApiValue(page: Page, key: string): Promise<unknown> {
  return page.evaluate((name): unknown => {
    const api: unknown = Reflect.get(globalThis, 'api')
    return typeof api === 'object' && api !== null ? Reflect.get(api, name) : undefined
  }, key)
}
