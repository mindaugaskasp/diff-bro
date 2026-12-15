import { describe, expect, it } from 'vitest'
import type { RunnerClient } from '../../../../src/Modules/Runner/Contract/RunnerClient'
import { runnerHarness } from './runnerHarness'

describe('settingsActions', () => {
  it('shows a request main refused for its shape as a bad request', async () => {
    const { store } = runnerHarness({ enableLanguage: () => Promise.reject(new Error('shape')) })
    await store.enable('php')
    expect(store.errorFor('php')).toBe('bad-request')
    expect(store.errorFor('python')).toBeNull()
  })

  it('keeps no status when main answers the status with a failure', async () => {
    // The channel's error side is never, so the failure carries no error to read.
    const failed: Awaited<ReturnType<RunnerClient['runnerStatus']>> = {
      ok: false,
      get error(): never {
        throw new Error('a status failure has no error')
      }
    }
    const { store } = runnerHarness({ runnerStatus: () => Promise.resolve(failed) })
    await store.load()
    expect(store.status).toBeNull()
    expect(store.isEnabled('python')).toBe(false)
  })
})
