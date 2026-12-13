import { describe, expect, it } from 'vitest'
import { composePreload } from '../../../../src/App/WindowApi/composePreload'
import {
  type LegacyVaultApi,
  legacyVaultApi
} from '../../../../src/App/WindowApi/Vault/legacyVaultApi'

type Sent = [name: string, request: unknown]

interface Bridge {
  readonly api: LegacyVaultApi
  readonly sent: Sent[]
  readonly sentSync: Sent[]
}

function apiOver(answer: () => Promise<unknown>, syncAnswer: unknown = null): Bridge {
  const sent: Sent[] = []
  const sentSync: Sent[] = []
  const modules = composePreload((name, request) => {
    sent.push([name, request])
    return answer()
  })
  const api = legacyVaultApi(modules, (name, request) => {
    sentSync.push([name, request])
    return syncAnswer
  })
  return { api, sent, sentSync }
}

const answering = (answer: unknown): Bridge => apiOver(() => Promise.resolve(answer))
const refusing = (): Bridge => apiOver(() => Promise.reject(new Error('bad-request: channel')))
const BOX = { iv: 'AAAA', ['data']: 'BBBB' }

describe('legacyVaultApi', () => {
  it('seals through the module and answers with the box alone', async () => {
    const { api, sent } = answering({ ok: true, value: BOX })
    await expect(api.vaultEncrypt('text', 'd1|1|2|')).resolves.toEqual(BOX)
    expect(sent).toEqual([['vault:encrypt', { plaintext: 'text', aad: 'd1|1|2|' }]])
  })

  it('opens through the module: the text, or null for an entry that does not open', async () => {
    const opened = answering({ ok: true, value: 'text' })
    await expect(opened.api.vaultDecrypt(BOX, 'bound')).resolves.toBe('text')
    expect(opened.sent).toEqual([['vault:decrypt', { box: BOX, aad: 'bound' }]])
    await expect(
      answering({ ok: true, value: null }).api.vaultDecrypt(BOX, 'x')
    ).resolves.toBeNull()
  })

  it('answers a key that cannot be had as an error, apart from null', async () => {
    const { api } = answering({ ok: false, error: 'vault-key-unavailable' })
    await expect(api.vaultEncrypt('text', 'bound')).resolves.toEqual({
      error: 'vault-key-unavailable'
    })
    await expect(api.vaultDecrypt(BOX, 'bound')).resolves.toEqual({
      error: 'vault-key-unavailable'
    })
  })

  it('answers a request main refuses for its shape, and never rejects', async () => {
    const { api } = refusing()
    await expect(api.vaultEncrypt('text', 'bound')).resolves.toEqual({ error: 'bad-request' })
    await expect(api.vaultDecrypt(BOX, 'bound')).resolves.toEqual({ error: 'bad-request' })
    await expect(api.storeSave('vault', '{}')).resolves.toEqual({ error: 'bad-request' })
  })

  it('reads a store while the window waits, and null where there is none', () => {
    const kept = apiOver(() => Promise.resolve(null), { ok: true, value: '{"entries":[]}' })
    expect(kept.api.storeLoad('vault')).toBe('{"entries":[]}')
    expect(kept.sentSync).toEqual([['store:load', { name: 'vault' }]])
    expect(
      apiOver(() => Promise.resolve(null), { ok: true, value: null }).api.storeLoad('x')
    ).toBeNull()
    expect(apiOver(() => Promise.resolve(null), null).api.storeLoad('x')).toBeNull()
    expect(apiOver(() => Promise.resolve(null), 'text').api.storeLoad('x')).toBeNull()
  })

  it('saves a store and says so in the old shape', async () => {
    const { api, sent } = answering({ ok: true, value: null })
    await expect(api.storeSave('settings', '{"a":1}')).resolves.toEqual({ ok: true })
    expect(sent).toEqual([['store:save', { name: 'settings', contents: '{"a":1}' }]])
  })

  it('reveals a store, or says which was not one', async () => {
    const shown = answering({ ok: true, value: null })
    await expect(shown.api.storeReveal('vault')).resolves.toEqual({ ok: true })
    expect(shown.sent).toEqual([['store:reveal', { name: 'vault' }]])
    const unknown = answering({ ok: false, error: 'unknown-store' })
    await expect(unknown.api.storeReveal('settings')).resolves.toEqual({ error: 'unknown-store' })
  })

  it('says where the files are', async () => {
    const { api, sent } = answering({ ok: true, value: { dir: '/profile', isDefault: true } })
    await expect(api.dataDirGet()).resolves.toEqual({ dir: '/profile', isDefault: true })
    expect(sent).toEqual([['datadir:get', {}]])
  })

  it('says nothing of the files when main refuses to', async () => {
    const { api } = answering({ ok: false, error: 'unreadable' })
    await expect(api.dataDirGet()).resolves.toBeNull()
  })

  it('answers a move with the folder, and a move backed out of as cancelled', async () => {
    const moved = answering({ ok: true, value: { dir: '/chosen' } })
    await expect(moved.api.dataDirChoose()).resolves.toEqual({ ok: true, dir: '/chosen' })
    await expect(moved.api.dataDirReset()).resolves.toEqual({ ok: true, dir: '/chosen' })
    expect(moved.sent.map(([name]) => name)).toEqual(['datadir:choose', 'datadir:reset'])
    const backedOut = answering({ ok: false, error: 'cancelled' })
    await expect(backedOut.api.dataDirChoose()).resolves.toEqual({ canceled: true })
    await expect(backedOut.api.dataDirReset()).resolves.toEqual({ canceled: true })
  })

  it('opens the folder and relaunches through their own channels', async () => {
    const { api, sent } = answering({ ok: true, value: null })
    await expect(api.dataDirReveal()).resolves.toEqual({ ok: true })
    await api.relaunch()
    expect(sent).toEqual([
      ['datadir:reveal', {}],
      ['app:relaunch', {}]
    ])
  })
})
