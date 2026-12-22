import { describe, expect, it } from 'vitest'
import { storeCharLimit } from '../../../../src/Modules/Vault/Domain/storeCharLimit'
import { STORE_NAMES } from '../../../../src/Modules/Vault/Domain/storeNames'
import { MAX_REQUEST_TEXT_CHARS } from '../../../../src/Shared/Kernel/maxRequestTextChars'

const MEBI = 1024 * 1024

describe('storeCharLimit', () => {
  it('lets the two libraries be as long as one request may be', () => {
    expect(MAX_REQUEST_TEXT_CHARS).toBe(256 * MEBI)
    expect(storeCharLimit('vault')).toBe(MAX_REQUEST_TEXT_CHARS)
    expect(storeCharLimit('snippets')).toBe(MAX_REQUEST_TEXT_CHARS)
  })

  it('holds every other store to sixteen mebi, three times what a session may be', () => {
    const others = STORE_NAMES.filter((name) => name !== 'vault' && name !== 'snippets')
    expect(others.map((name) => storeCharLimit(name))).toEqual(others.map(() => 16 * MEBI))
  })
})
