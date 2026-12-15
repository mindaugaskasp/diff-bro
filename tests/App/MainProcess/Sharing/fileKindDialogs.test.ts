import { describe, expect, it, vi } from 'vitest'

const shown: unknown[] = []

vi.mock('electron', () => ({
  dialog: {
    showSaveDialog: async (options: unknown): Promise<object> => {
      shown.push(options)
      return Promise.resolve({ canceled: false, filePath: '/backups/config.zip' })
    }
  }
}))

const { FILE_KIND_DIALOGS } =
  await import('../../../../src/App/MainProcess/Sharing/fileKindDialogs')

describe('FILE_KIND_DIALOGS', () => {
  it('starts a save dialog on no name when the kind gives none', async () => {
    const kind = { title: 'Back up', filterName: 'Archive', extension: 'zip' }
    await expect(FILE_KIND_DIALOGS.saveFile(kind)).resolves.toBe('/backups/config.zip')
    expect(shown).toEqual([
      { title: 'Back up', filters: [{ name: 'Archive', extensions: ['zip'] }] }
    ])
  })
})
