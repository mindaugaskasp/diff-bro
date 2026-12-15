import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { comparisonLibrary } from '../../../../src/App/RendererProcess/Comparison/comparisonLibrary'
import { useSnippetStore } from '../../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { useVaultStore } from '../../../../src/App/RendererProcess/Vault/useVaultStore'
import { recordingApi } from '../recordingApi'

const answering = (answer: unknown) => async (): Promise<unknown> => Promise.resolve(answer)
const SEAL_REPLY = answering({ ok: true, value: { iv: 'iv', data: 'sealed' } })
const DRAFT = { name: 'Note', content: 'echo 1', language: 'shell' }

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
})

describe('comparisonLibrary snippets', () => {
  it('reads a snippet as a side, a secret one as secret, and an unknown one as none', async () => {
    recordingApi({ sealText: SEAL_REPLY, openText: answering({ ok: true, value: 'echo 1' }) })
    const snippets = useSnippetStore()
    const id = (await snippets.create(DRAFT)) ?? ''
    const side = await comparisonLibrary.sourceOf(id)
    Object.assign(snippets.entries[0] ?? {}, { secret: true })
    const secret = await comparisonLibrary.sourceOf(id)
    expect([side, secret, await comparisonLibrary.sourceOf('gone')]).toEqual([
      { path: null, name: 'Note', content: 'echo 1', snippetId: id },
      'secret',
      null
    ])
  })

  it('keeps pasted text as a snippet and opens it for editing', async () => {
    recordingApi({ sealText: SEAL_REPLY })
    await comparisonLibrary.keepClipboard('copied', 'plaintext')
    const snippets = useSnippetStore()
    expect(snippets.editingSnippet).toEqual({ id: snippets.entries[0]?.id })
  })

  it('opens nothing for editing when the text could not be kept', async () => {
    recordingApi()
    await comparisonLibrary.keepClipboard('copied', 'plaintext')
    expect(useSnippetStore().editingSnippet).toBeNull()
  })

  it('opens a snippet the launcher saved, and imports a snippets file', async () => {
    const api = recordingApi({ openFile: answering(null) })
    comparisonLibrary.openSnippet('snippet-1')
    await expect(comparisonLibrary.importFromFile()).resolves.toEqual({
      ok: false,
      error: 'cancelled'
    })
    expect([useSnippetStore().editingSnippet, api.callsTo('openFile')]).toEqual([
      { id: 'snippet-1' },
      [['snippets']]
    ])
  })
})

describe('comparisonLibrary saved diffs', () => {
  it('reads a saved diff, and none that is gone', async () => {
    const payload = { mode: 'paste', pasteLeft: 'a' }
    recordingApi({
      sealText: SEAL_REPLY,
      openText: answering({ ok: true, value: JSON.stringify(payload) })
    })
    const id = (await useVaultStore().save('diff', null, payload)) ?? ''
    expect([
      await comparisonLibrary.savedDiff(id),
      await comparisonLibrary.savedDiff('gone')
    ]).toEqual([payload, null])
  })
})
