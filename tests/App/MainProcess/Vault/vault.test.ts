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
})
