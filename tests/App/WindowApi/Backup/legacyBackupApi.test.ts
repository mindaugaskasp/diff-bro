import { describe, expect, it } from 'vitest'
import { composePreload } from '../../../../src/App/WindowApi/composePreload'
import {
  type LegacyBackupApi,
  legacyBackupApi
} from '../../../../src/App/WindowApi/Backup/legacyBackupApi'

type Sent = [name: string, request: unknown]

function apiOver(answer: () => Promise<unknown>): { api: LegacyBackupApi; sent: Sent[] } {
  const sent: Sent[] = []
  const modules = composePreload((name, request) => {
    sent.push([name, request])
    return answer()
  })
  return { api: legacyBackupApi(modules), sent }
}

const answering = (answer: unknown): ReturnType<typeof apiOver> =>
  apiOver(() => Promise.resolve(answer))

describe('legacyBackupApi', () => {
  // An age the pane does not offer must never be swapped for one it does.
  it('sends no prune for an age the app does not offer', async () => {
    const { api, sent } = answering({ ok: true, value: { removed: 9, freed: 9 } })
    for (const days of [0, 1, 30, -7, 7.5, Number.NaN]) {
      await expect(api.pruneBackups(days)).resolves.toEqual({ ok: false, error: 'bad-request' })
    }
    expect(sent).toEqual([])
  })

  it('lists no backups, and prunes none, when main answers with a refusal', async () => {
    const refused = answering({ ok: false, error: 'unreadable' })
    await expect(refused.api.listBackups()).resolves.toEqual([])
    await expect(refused.api.pruneBackups(7)).resolves.toEqual({ ok: false, error: 'bad-request' })
  })

  it('answers a request main refuses, and never rejects', async () => {
    const refusing = apiOver(() => Promise.reject(new Error('bad-request: backup:restore')))
    await expect(refusing.api.restoreBackup('x')).resolves.toEqual({
      ok: false,
      error: 'bad-request'
    })
  })

  it('sends each call as one request object and answers in the shapes the pane reads', async () => {
    const pruned = answering({ ok: true, value: { removed: 2, freed: 10 } })
    await expect(pruned.api.pruneBackups(14)).resolves.toEqual({ ok: true, removed: 2, freed: 10 })
    await pruned.api.pruneBackups(7)
    expect(pruned.sent).toEqual([
      ['backup:prune', { days: 14 }],
      ['backup:prune', { days: 7 }]
    ])
    const restored = answering({ ok: true, value: { diffs: 1, snippets: 2 } })
    await expect(restored.api.restoreBackup('n.json')).resolves.toEqual({
      ok: true,
      diffs: 1,
      snippets: 2
    })
    expect(restored.sent).toEqual([['backup:restore', { name: 'n.json' }]])
    await expect(
      answering({ ok: false, error: 'unreadable' }).api.restoreBackup('n.json')
    ).resolves.toEqual({ ok: false, error: 'unreadable' })
    const listed = [{ name: 'n.json', at: 1, bytes: 2 }]
    await expect(answering({ ok: true, value: listed }).api.listBackups()).resolves.toEqual(listed)
  })
})
