import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { holdWrites, releaseWrites, storeText, storedJson, storedText } from './helpersSubject'

beforeEach(() => {
  localStorage.clear()
  Reflect.deleteProperty(window, 'api')
})
afterEach(() => {
  releaseWrites(false)
  Reflect.deleteProperty(window, 'api')
})

function fileStore(): Record<string, string> {
  const files: Record<string, string> = {}
  Reflect.set(window, 'api', {
    storeLoad: (name: string): string | null => files[name] ?? null,
    storeSave: (name: string, contents: string): void => {
      files[name] = contents
    }
  })
  return files
}

describe('a window with no store channel', () => {
  it('keeps the text in local storage, under the app prefix', () => {
    storeText('vault', '{"x":1}')
    expect(localStorage.getItem('diffbro.vault')).toBe('{"x":1}')
    expect(storedText('vault')).toBe('{"x":1}')
  })

  it('answers null for a name never stored', () => {
    expect(storedText('vault')).toBeNull()
  })

  it('falls back when the channel is there but not a function', () => {
    Reflect.set(window, 'api', { storeLoad: 'no', storeSave: 'no' })
    storeText('vault', 'kept')
    expect(localStorage.getItem('diffbro.vault')).toBe('kept')
    expect(storedText('vault')).toBe('kept')
  })
})

describe('a window with the store channel', () => {
  it('reads and writes through the file store, never local storage', () => {
    const files = fileStore()
    storeText('snippets', '{"a":2}')
    expect(files['snippets']).toBe('{"a":2}')
    expect(storedText('snippets')).toBe('{"a":2}')
    expect(localStorage.getItem('diffbro.snippets')).toBeNull()
  })

  it('ignores an old local storage copy when the file store has none', () => {
    const files = fileStore()
    localStorage.setItem('diffbro.vault', '{"old":true}')
    expect(storedText('vault')).toBeNull()
    expect(files['vault']).toBeUndefined()
  })

  it('reads the file store over a stale local copy', () => {
    const files = fileStore()
    files['vault'] = '{"current":1}'
    localStorage.setItem('diffbro.vault', '{"stale":1}')
    expect(storedText('vault')).toBe('{"current":1}')
  })
})

describe('held writes', () => {
  it('keeps the latest write to a held name until released, and drops it on discard', () => {
    const files = fileStore()
    holdWrites(['settings'])
    storeText('settings', 'a')
    storeText('settings', 'b')
    storeText('vault', 'v')
    expect(files).toEqual({ vault: 'v' })
    releaseWrites(true)
    expect(files['settings']).toBe('b')

    holdWrites(['settings'])
    storeText('settings', 'c')
    releaseWrites(false)
    expect(files['settings']).toBe('b')
    storeText('settings', 'd')
    expect(files['settings']).toBe('d')
  })

  it('writes nothing on a release with nothing held', () => {
    const files = fileStore()
    releaseWrites(true)
    expect(files).toEqual({})
  })

  it('writes nothing when a held name was never written', () => {
    const files = fileStore()
    holdWrites(['settings', 'theme'])
    releaseWrites(true)
    expect(files).toEqual({})
  })

  it('releases every held name it was written under', () => {
    const files = fileStore()
    holdWrites(['settings', 'theme'])
    storeText('settings', 's')
    storeText('theme', 'dark')
    releaseWrites(true)
    expect(files).toEqual({ settings: 's', theme: 'dark' })
  })

  it('a second hold replaces the first, and drops what it held', () => {
    const files = fileStore()
    holdWrites(['settings'])
    storeText('settings', 'held')
    holdWrites(['theme'])
    storeText('settings', 'now')
    expect(files['settings']).toBe('now')
    releaseWrites(true)
    expect(files['settings']).toBe('now')
  })

  it('a release ends the hold, so the next write goes straight through', () => {
    const files = fileStore()
    holdWrites(['settings'])
    releaseWrites(true)
    storeText('settings', 'direct')
    expect(files['settings']).toBe('direct')
  })
})

describe('stored JSON', () => {
  it('parses what is stored', () => {
    const files = fileStore()
    files['settings'] = '{"locale":"lt"}'
    expect(storedJson('settings')).toEqual({ locale: 'lt' })
  })

  it('answers an empty object for a missing, null or corrupt value', () => {
    const files = fileStore()
    expect(storedJson('settings')).toEqual({})
    files['settings'] = 'null'
    expect(storedJson('settings')).toEqual({})
    files['settings'] = '{nope'
    expect(storedJson('settings')).toEqual({})
  })

  it('answers the fallback it was given instead', () => {
    const files = fileStore()
    const fallback = { tips: [] }
    expect(storedJson('onboarding', fallback)).toBe(fallback)
    files['onboarding'] = '{broken'
    expect(storedJson('onboarding', fallback)).toBe(fallback)
  })

  it('keeps a stored falsy value that is not null', () => {
    const files = fileStore()
    files['count'] = '0'
    expect(storedJson('count', { none: true })).toBe(0)
    files['count'] = 'false'
    expect(storedJson('count', { none: true })).toBe(false)
  })
})
