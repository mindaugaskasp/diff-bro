import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'

const profile = mkdtempSync(join(tmpdir(), 'diffbro-app-vault-'))

vi.mock('electron', () => ({
  app: { ['getPath']: (): string => profile },
  dialog: {
    showOpenDialog: (): Promise<object> => Promise.resolve({ canceled: false, filePaths: [] })
  },
  safeStorage: {},
  shell: {}
}))

const { VAULT } = await import('../../../../src/App/MainProcess/Vault/vault')

afterAll(() => {
  rmSync(profile, { recursive: true, force: true })
})

describe('the vault main starts', () => {
  it('moves nothing when the picker hands back no folder', async () => {
    const choose = VAULT.routes.find((candidate) => candidate.channel.name === 'datadir:choose')
    await expect(choose?.answer({})).resolves.toEqual({ ok: false, error: 'cancelled' })
    expect(VAULT.folder()).toBe(profile)
  })

  it('knows a save that has not landed, and waits for it', async () => {
    const save = VAULT.routes.find((candidate) => candidate.channel.name === 'store:save')
    expect(VAULT.hasUnwrittenStores()).toBe(false)
    const saving = save?.answer({ name: 'settings', contents: '{"theme":"nord"}' })
    expect([VAULT.hasUnwrittenStores(), VAULT.settings()]).toEqual([true, { theme: 'nord' }])
    await VAULT.settleStores()
    expect(VAULT.hasUnwrittenStores()).toBe(false)
    await expect(saving).resolves.toEqual({ ok: true, value: null })
  })
})
