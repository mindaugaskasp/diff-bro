import { describe, expect, it } from 'vitest'
import { composePreload } from '../../../../src/App/WindowApi/composePreload'
import { legacyComparisonApi } from '../../../../src/App/WindowApi/Comparison/legacyComparisonApi'

type Sent = [name: string, request: unknown]

function apiAnswering(answer: unknown): {
  api: ReturnType<typeof legacyComparisonApi>
  sent: Sent[]
} {
  const sent: Sent[] = []
  const modules = composePreload((name, request) => {
    sent.push([name, request])
    return Promise.resolve(answer)
  })
  return { api: legacyComparisonApi(modules), sent }
}

const FILE = { name: 'a.txt', path: '/a.txt', content: 'A' }

describe('legacyComparisonApi', () => {
  it('answers each copied file, a refusal by its code', async () => {
    const copied = [
      { ok: true, value: FILE },
      { ok: false, error: { code: 'too-large', name: 'b.bin' } }
    ]
    const { api, sent } = apiAnswering({ ok: true, value: copied })
    await expect(api.readClipboardFiles()).resolves.toEqual([
      FILE,
      { error: 'too-large', name: 'b.bin' }
    ])
    expect(sent).toEqual([['clipboard:readFiles', {}]])
  })

  it('answers the paths of a two-file pick, and none when main refuses', async () => {
    const picked = apiAnswering({ ok: true, value: ['/a.txt', '/b.txt'] })
    await expect(picked.api.openFilePair()).resolves.toEqual(['/a.txt', '/b.txt'])
    expect(picked.sent).toEqual([['file:openPair', {}]])
    const refused = apiAnswering({ ok: false, error: 'internal-error' })
    await expect(refused.api.openFilePair()).resolves.toEqual([])
  })

  it('answers no copied files when the clipboard cannot be read', async () => {
    const { api } = apiAnswering({ ok: false, error: 'unreadable' })
    await expect(api.readClipboardFiles()).resolves.toEqual([])
  })
})
