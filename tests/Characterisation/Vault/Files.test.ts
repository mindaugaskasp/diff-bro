import { describe, expect, it } from 'vitest'
import {
  TRAVELLING_FILES,
  STORE_NAMES,
  isStoreName,
  plannedCopies,
  revealableStoreFile
} from './filesSubject'

const STORES = [
  'vault',
  'snippets',
  'session',
  'settings',
  'theme',
  'email',
  'onboarding',
  'sidebar',
  'historyPanel',
  'mermaidPreview',
  'editorFont',
  'mergePanes',
  'tools',
  'tagSections',
  'zoom',
  'outputZoom'
]
const KEY_FILES = [
  'identity.key',
  'identity.pub',
  'trusted-keys.json',
  'vault.key',
  'retired-keys.key'
]
const NOT_STORES = [
  '../../evil',
  '../vault',
  '..%2Fvault',
  'a/b',
  'a\\b',
  '/etc/passwd',
  'C:\\vault',
  '',
  '.',
  '..',
  'vault.json',
  'Vault',
  ' vault',
  'vault\u0000'
]

describe('the named stores', () => {
  it('are these sixteen, and no other', () => {
    expect(STORE_NAMES).toEqual(STORES)
    for (const name of STORES) expect(isStoreName(name)).toBe(true)
  })

  it.each(NOT_STORES)('do not include %j', (name) => {
    expect(isStoreName(name)).toBe(false)
  })

  it('do not include a data file that is not a store', () => {
    for (const name of ['trusted-keys', 'identity', 'vault.key', 'retired-keys', 'data-location']) {
      expect(isStoreName(name)).toBe(false)
    }
  })

  it('do not include what is not text', () => {
    for (const name of [null, undefined, 7, ['vault'], { name: 'vault' }, true]) {
      expect(isStoreName(name)).toBe(false)
    }
  })

  it('do not include a name every object inherits', () => {
    for (const name of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
      expect(isStoreName(name)).toBe(false)
    }
  })
})

describe('the store files Show in folder may select', () => {
  it('are the two that hold saved items', () => {
    expect(revealableStoreFile('vault')).toBe('vault.json')
    expect(revealableStoreFile('snippets')).toBe('snippets.json')
  })

  it('are no other store', () => {
    for (const name of STORES.filter((store) => store !== 'vault' && store !== 'snippets')) {
      expect(revealableStoreFile(name)).toBeNull()
    }
  })

  it.each([...NOT_STORES, 'trusted-keys', 'constructor'])('do not include %j', (name) => {
    expect(revealableStoreFile(name)).toBeNull()
  })

  it('do not include what is not text', () => {
    for (const name of [null, undefined, 7, ['vault'], { name: 'vault' }]) {
      expect(revealableStoreFile(name)).toBeNull()
    }
  })
})

describe('the files that travel with the data folder', () => {
  it('are every store’s file, then the keys and the trust store', () => {
    expect(TRAVELLING_FILES).toEqual([...STORES.map((name) => `${name}.json`), ...KEY_FILES])
  })
})

describe('planning a move of the data folder', () => {
  const files = ['vault.json', 'vault.key', 'settings.json']
  const move = { files, from: '/old', to: '/new' }

  it('copies what only the source has, either way', () => {
    const existing = ['/old/vault.json', '/old/vault.key']
    const copies = [
      { from: '/old/vault.json', to: '/new/vault.json', displace: null },
      { from: '/old/vault.key', to: '/new/vault.key', displace: null }
    ]
    expect(plannedCopies({ ...move, existing })).toEqual(copies)
    expect(plannedCopies({ ...move, existing, isSourceWinning: true })).toEqual(copies)
    expect(plannedCopies({ ...move, existing, isSourceWinning: false })).toEqual(copies)
  })

  it('keeps what a chosen folder already has, file by file', () => {
    const existing = ['/old/vault.json', '/old/vault.key', '/new/vault.json']
    expect(plannedCopies({ ...move, existing })).toEqual([
      { from: '/old/vault.key', to: '/new/vault.key', displace: null }
    ])
  })

  it('carries the data in use home on a reset, moving the stale copy aside', () => {
    const existing = ['/old/vault.json', '/old/vault.key', '/new/vault.json']
    expect(plannedCopies({ ...move, existing, isSourceWinning: true })).toEqual([
      { from: '/old/vault.json', to: '/new/vault.json', displace: '/new/vault.json.superseded' },
      { from: '/old/vault.key', to: '/new/vault.key', displace: null }
    ])
  })

  it('never moves aside a file the source has nothing to put in place of', () => {
    const existing = ['/new/vault.json', '/new/settings.json']
    expect(plannedCopies({ ...move, existing, isSourceWinning: true })).toEqual([])
    expect(plannedCopies({ ...move, existing })).toEqual([])
  })

  it('plans nothing when neither side has a file, or no file is named', () => {
    expect(plannedCopies({ ...move, existing: [] })).toEqual([])
    expect(plannedCopies({ ...move, files: [], existing: ['/old/vault.json'] })).toEqual([])
  })

  it('plans the files in the order they are named', () => {
    const existing = files.map((name) => `/old/${name}`)
    expect(plannedCopies({ ...move, existing }).map((copy) => copy.from)).toEqual(existing)
  })
})
