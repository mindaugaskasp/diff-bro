import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ app: {}, BrowserWindow: {}, dialog: {} }))
vi.mock('../../../src/App/MainProcess/vault', () => ({ VAULT: {} }))

const { runnerLent } = await import('../../../src/App/MainProcess/runnerLent')

describe('runnerLent', () => {
  it('refuses to name a page for a request no page sent', () => {
    expect(() => runnerLent.senderOf({})).toThrow('no page sent this')
    expect(() => runnerLent.senderOf({ sender: { id: 'one' } })).toThrow('no page sent this')
  })
})
