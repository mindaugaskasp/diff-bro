import { describe, expect, it } from 'vitest'
import { composePreload } from '../../../../src/App/WindowApi/composePreload'
import { legacyOnboardingApi } from '../../../../src/App/WindowApi/Onboarding/legacyOnboardingApi'

const PAIR = [
  { name: 'before.json', path: null, content: '{}' },
  { name: 'after.json', path: null, content: '[]' }
]

function apiAnswering(answer: unknown): ReturnType<typeof legacyOnboardingApi> & {
  readonly sent: unknown[]
} {
  const sent: unknown[] = []
  const modules = composePreload(async (name, request) => {
    sent.push([name, request])
    return Promise.resolve(answer)
  })
  return { ...legacyOnboardingApi(modules), sent }
}

describe('legacyOnboardingApi', () => {
  it('asks with nothing and answers the pair itself', async () => {
    const api = apiAnswering({ ok: true, value: PAIR })
    await expect(api.demoFiles()).resolves.toEqual(PAIR)
    expect(api.sent).toEqual([['demo:files', {}]])
  })

  it('answers no files when the answer is not a success', async () => {
    await expect(apiAnswering({ ok: false, error: 'refused' }).demoFiles()).resolves.toEqual([])
  })
})
