import { describe, expect, it } from 'vitest'
import {
  comparisonFiles,
  comparisonOutlet
} from '../../../../src/App/RendererProcess/Comparison/comparisonOutlets'
import { recordingApi } from '../recordingApi'

const answering = (answer: unknown) => async (): Promise<unknown> => Promise.resolve(answer)
const FILE = { name: 'a.txt', path: '/a.txt', content: 'a' }

describe('comparisonFiles', () => {
  it('asks main to pick a file and to read one, quietly where asked', async () => {
    const api = recordingApi({ openFile: answering(FILE), readFile: answering(null) })
    await expect(comparisonFiles.pick('left')).resolves.toMatchObject(FILE)
    await expect(comparisonFiles.read('/b.txt', true)).resolves.toBeNull()
    expect(api.calls.map((call) => [call.channel, ...call.given])).toEqual([
      ['openFile', 'left'],
      ['readFile', '/b.txt', { quiet: true }]
    ])
  })
})

describe('comparisonFiles.pickPair', () => {
  it('asks main for both files in one dialog', async () => {
    const api = recordingApi({ openFilePair: answering(['/a.txt', '/b.txt']) })
    await expect(comparisonFiles.pickPair()).resolves.toEqual(['/a.txt', '/b.txt'])
    expect(api.callsTo('openFilePair')).toEqual([[]])
  })
})

describe('comparisonOutlet', () => {
  it('copies text through main', async () => {
    const api = recordingApi({ copyText: answering({ ok: true }) })
    await expect(comparisonOutlet.copyText('diff')).resolves.toEqual({ ok: true })
    expect(api.callsTo('copyText')).toEqual([['diff']])
  })

  it('answers the name a file was copied as, and none where it was not', async () => {
    recordingApi({ copyAsFile: answering({ ok: true, name: 'a.diff' }) })
    const copied = await comparisonOutlet.copyFile('a.diff', 'text')
    recordingApi({ copyAsFile: answering({ ok: true }) })
    const unnamed = await comparisonOutlet.copyFile('a.diff', 'text')
    recordingApi({ copyAsFile: answering({ ok: false, name: 'a.diff' }) })
    const refused = await comparisonOutlet.copyFile('a.diff', 'text')
    expect([copied, unnamed, refused]).toEqual(['a.diff', null, null])
  })

  it('answers whether the export was written', async () => {
    const asked = { text: 'diff', format: 'patch', name: 'a.diff' }
    recordingApi({ exportDiffFile: answering({ ok: true }) })
    const written = await comparisonOutlet.exportText(asked)
    recordingApi({ exportDiffFile: answering(undefined) })
    const unanswered = await comparisonOutlet.exportText(asked)
    recordingApi({ exportDiffFile: answering({ ok: false, error: 'not-written' }) })
    expect([written, unanswered, await comparisonOutlet.exportText(asked)]).toEqual([
      { ok: true, isUnwritable: false },
      { ok: false, isUnwritable: false },
      { ok: false, isUnwritable: true }
    ])
  })
})
