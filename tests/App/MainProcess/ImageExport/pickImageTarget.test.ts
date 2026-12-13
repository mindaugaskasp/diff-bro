import { describe, expect, it, vi } from 'vitest'

const asked: unknown[][] = []

vi.mock('electron', () => ({
  BrowserWindow: { ['getAllWindows']: (): unknown[] => [] },
  dialog: {
    showSaveDialog: async (...given: unknown[]): Promise<object> => {
      asked.push(given)
      return Promise.resolve({ canceled: false, filePath: '/pictures/diff.png' })
    }
  }
}))
vi.mock('../../../../src/App/MainProcess/Locale/t', () => ({ t: (key: string): string => key }))

const { pickImageTarget } =
  await import('../../../../src/App/MainProcess/ImageExport/pickImageTarget')

describe('pickImageTarget', () => {
  it('asks over no window when the page that asked has none', async () => {
    await expect(pickImageTarget('diff', { sender: {} })).resolves.toBe('/pictures/diff.png')
    expect(asked).toEqual([
      [
        {
          title: 'dialog.exportImage',
          defaultPath: 'diff.png',
          filters: [{ name: 'fileFilter.png', extensions: ['png'] }]
        }
      ]
    ])
  })
})
