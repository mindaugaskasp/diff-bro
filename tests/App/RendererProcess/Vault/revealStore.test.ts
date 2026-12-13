import { afterEach, describe, expect, it } from 'vitest'
import { revealStore } from '../../../../src/App/RendererProcess/Vault/revealStore'

afterEach(() => {
  Reflect.deleteProperty(window, 'api')
})

describe('showing a store in its folder', () => {
  it('asks main by the store name alone', () => {
    const asked: unknown[] = []
    Reflect.set(window, 'api', {
      storeReveal: async (name: unknown) => {
        asked.push(name)
        return Promise.resolve({})
      }
    })
    revealStore('snippets')
    revealStore('vault')
    expect(asked).toEqual(['snippets', 'vault'])
  })
})
