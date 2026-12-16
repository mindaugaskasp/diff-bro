import { describe, expect, it } from 'vitest'
import {
  type ConfigArchive,
  configArchiveOf
} from '../../../../src/App/MainProcess/Backup/configArchiveOf'
import { err } from '../../../../src/Shared/Kernel/err'
import { ok } from '../../../../src/Shared/Kernel/ok'

function backupOpening(bundle: unknown, asked: unknown[][] = []): ConfigArchive {
  return {
    sealConfig: async (...given): Promise<string> => {
      asked.push(['seal', ...given])
      return Promise.resolve('sealed')
    },
    openConfig: async (...given): ReturnType<ConfigArchive['openConfig']> => {
      asked.push(['open', ...given])
      return Promise.resolve(ok(bundle))
    },
    zipArchive: (...given): ReturnType<ConfigArchive['zipArchive']> => {
      asked.push(['zip', ...given])
      return ok('/out.diffbroconf.zip')
    }
  }
}

const noTarget = (): null => null

describe('configArchiveOf', () => {
  it('hands sealing and zipping to the Backup module as asked', async () => {
    const asked: unknown[][] = []
    const targets = ['/out']
    const archive = configArchiveOf(backupOpening({}, asked), () => targets.shift() ?? null)
    await expect(archive.sealConfig({ settings: {} }, 'pw')).resolves.toBe('sealed')
    expect(archive.zipArchive('blob')).toEqual(ok('/out.diffbroconf.zip'))
    expect(asked).toEqual([
      ['seal', { settings: {} }, 'pw'],
      ['zip', '/out', 'blob']
    ])
  })

  it('zips nothing when the terminal named no destination', () => {
    const asked: unknown[][] = []
    const archive = configArchiveOf(backupOpening({}, asked), noTarget)
    expect(archive.zipArchive('blob')).toEqual(err('no-backup-target'))
    expect(asked).toEqual([])
  })

  it('opens a bundle into its own fields for Sharing to vet', async () => {
    const archive = configArchiveOf(
      backupOpening({ settings: { theme: 'nord' }, vault: [] }),
      noTarget
    )
    await expect(archive.openConfig('blob', 'pw')).resolves.toEqual(
      ok({ settings: { theme: 'nord' }, vault: [] })
    )
  })

  it('reads a bundle with no fields as an empty one', async () => {
    for (const bundle of [7, 'text', true]) {
      await expect(
        configArchiveOf(backupOpening(bundle), noTarget).openConfig('blob', 'pw')
      ).resolves.toEqual(ok({}))
    }
  })

  it('refuses a bundle of null as no configuration', async () => {
    await expect(
      configArchiveOf(backupOpening(null), noTarget).openConfig('blob', 'pw')
    ).resolves.toEqual(err('not-a-config-file'))
  })

  it("passes the Backup module's refusal on", async () => {
    const archive = configArchiveOf(
      { ...backupOpening({}), openConfig: async () => Promise.resolve(err('wrong-passphrase')) },
      noTarget
    )
    await expect(archive.openConfig('blob', 'pw')).resolves.toEqual(err('wrong-passphrase'))
  })

  it('answers a passphrase that is not text as a wrong one, without deriving a key', async () => {
    const asked: unknown[][] = []
    const archive = configArchiveOf(backupOpening({}, asked), noTarget)
    for (const passphrase of [undefined, 42, new Uint8Array([112, 119])]) {
      await expect(archive.openConfig('blob', passphrase)).resolves.toEqual(err('wrong-passphrase'))
    }
    expect(asked).toEqual([])
  })
})
