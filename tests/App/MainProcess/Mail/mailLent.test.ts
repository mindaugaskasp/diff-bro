import { describe, expect, it, vi } from 'vitest'

const asked: unknown[][] = []

vi.mock('electron', () => ({
  BrowserWindow: { ['getAllWindows']: (): unknown[] => [] },
  dialog: {
    showMessageBox: async (...given: unknown[]): Promise<object> => {
      asked.push(given)
      return Promise.resolve({ response: 0 })
    }
  },
  shell: {}
}))
vi.mock('../../../../src/App/MainProcess/Sharing/sharingLent', () => ({ SHARING_LENT: {} }))

const { mailLent } = await import('../../../../src/App/MainProcess/Mail/mailLent')

describe('mailLent.showMessageBox', () => {
  it('asks over no window when the one it was given is no longer open', async () => {
    await mailLent.showMessageBox({ id: 'closed' }, { message: 'Send?' })
    expect(asked).toEqual([[{ message: 'Send?' }]])
  })
})
