import { describe, expect, it } from 'vitest'
import { BACKUP_ARCHIVE } from '../../../../src/App/MainProcess/Backup/backupArchive'

describe('BACKUP_ARCHIVE', () => {
  it('refuses every use until the Backup module has started', async () => {
    const { archive } = BACKUP_ARCHIVE
    await expect(archive.sealConfig({}, 'pass')).rejects.toThrow('has not started')
    await expect(archive.openConfig('blob', 'pass')).rejects.toThrow('has not started')
    expect(() => archive.zipArchive('/out.zip', 'blob')).toThrow('has not started')
  })

  it('passes each use to the archive the Backup module lends', async () => {
    const asked: unknown[][] = []
    BACKUP_ARCHIVE.lend({
      sealConfig: async (...given) => {
        asked.push(['seal', ...given])
        return Promise.resolve('sealed')
      },
      openConfig: async (...given) => {
        asked.push(['open', ...given])
        return Promise.resolve({ ok: true, value: {} })
      },
      zipArchive: (...given) => {
        asked.push(['zip', ...given])
        return { ok: true, value: '/out.zip' }
      }
    })
    const { archive } = BACKUP_ARCHIVE
    await expect(archive.sealConfig({ a: 1 }, 'pass')).resolves.toBe('sealed')
    await expect(archive.openConfig('blob', 'pass')).resolves.toEqual({ ok: true, value: {} })
    expect(archive.zipArchive('/out.zip', 'blob')).toEqual({ ok: true, value: '/out.zip' })
    expect(asked).toEqual([
      ['seal', { a: 1 }, 'pass'],
      ['open', 'blob', 'pass'],
      ['zip', '/out.zip', 'blob']
    ])
  })
})
