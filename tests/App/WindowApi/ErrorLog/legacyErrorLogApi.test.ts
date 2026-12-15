import { describe, expect, it } from 'vitest'
import { composePreload } from '../../../../src/App/WindowApi/composePreload'
import {
  type LegacyErrorLogApi,
  legacyErrorLogApi
} from '../../../../src/App/WindowApi/ErrorLog/legacyErrorLogApi'

type Sent = [name: string, request: unknown]

function answering(answer: unknown): { api: LegacyErrorLogApi; sent: Sent[] } {
  const sent: Sent[] = []
  const modules = composePreload(async (name, request) => {
    sent.push([name, request])
    return Promise.resolve(answer)
  })
  return { api: legacyErrorLogApi(modules), sent }
}

describe('legacyErrorLogApi', () => {
  it('sends a page’s failure as it is and answers that it was logged', async () => {
    const { api, sent } = answering({ ok: true, value: null })
    await expect(api.logError({ message: 'boom' })).resolves.toBe(true)
    await expect(api.clearLog()).resolves.toBe(true)
    await expect(api.revealLog()).resolves.toBeUndefined()
    expect(sent).toEqual([
      ['log:error', { message: 'boom' }],
      ['log:clear', {}],
      ['log:reveal', {}]
    ])
  })

  it('answers the log and its folder in the shapes the settings pane reads', async () => {
    const read = answering({ ok: true, value: { path: '/logs/a.log', content: 'x' } })
    await expect(read.api.readLog()).resolves.toEqual({ path: '/logs/a.log', content: 'x' })
    const folder = answering({ ok: true, value: { dir: '/logs', isDefault: true } })
    await expect(folder.api.logDirGet()).resolves.toEqual({ dir: '/logs', isDefault: true })
    const moved = answering({ ok: true, value: { dir: '/mine' } })
    await expect(moved.api.logDirChoose()).resolves.toEqual({ ok: true, dir: '/mine' })
    await expect(moved.api.logDirReset()).resolves.toEqual({ ok: true, dir: '/mine' })
  })

  it('answers a folder dialog closed with nothing picked as not done', async () => {
    const { api } = answering({ ok: false, error: 'canceled' })
    await expect(api.logDirChoose()).resolves.toEqual({ ok: false })
  })

  // Main never refuses these; an answer that is not a success still reads as one the pane can show.
  it('reads a refusal as an empty log, an unknown folder and nothing done', async () => {
    const { api } = answering({ ok: false, error: 'refused' })
    await expect(api.logError(undefined)).resolves.toBe(false)
    await expect(api.clearLog()).resolves.toBe(false)
    await expect(api.readLog()).resolves.toEqual({ path: '', content: '' })
    await expect(api.logDirGet()).resolves.toEqual({})
    await expect(api.logDirReset()).resolves.toEqual({ ok: false })
  })
})
