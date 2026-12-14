import { describe, expect, it } from 'vitest'
import { runnerHarness } from './runnerHarness'

describe('runActions', () => {
  it('shows nothing for a start main never answered', async () => {
    const { store } = runnerHarness({ startRun: () => Promise.reject(new Error('gone')) })
    await store.start('tab-1', { language: 'python', code: 'print(1)' })
    expect(store.runFor('tab-1')).toBeNull()
  })
})
