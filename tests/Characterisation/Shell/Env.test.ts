import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEV_URL_VARIABLE, loadEnv } from './mainSubject'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('the dev server’s address', () => {
  it('is what npm run dev sets', async () => {
    const env = await loadEnv('http://localhost:5173')
    expect(env.devUrl()).toBe('http://localhost:5173')
  })

  it('is absent in a packaged build', async () => {
    const env = await loadEnv(undefined)
    expect(env.devUrl()).toBeUndefined()
  })

  it('keeps an empty variable as it is', async () => {
    const env = await loadEnv('')
    expect(env.devUrl()).toBe('')
  })

  it('is read once, at load', async () => {
    const env = await loadEnv('http://localhost:5173')
    vi.stubEnv(DEV_URL_VARIABLE, 'http://evil.example')
    expect(env.devUrl()).toBe('http://localhost:5173')
  })
})
