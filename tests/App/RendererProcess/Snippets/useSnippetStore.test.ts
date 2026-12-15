import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useSnippetStore } from '../../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { recordingApi } from '../recordingApi'

const SEAL_REPLY = async (): Promise<object> =>
  Promise.resolve({ ok: true, value: { iv: 'iv', data: 'sealed' } })
const REFUSE = async (): Promise<never> => Promise.reject(new Error('bad request'))
const DRAFT = { name: 'note', content: 'echo 1', language: 'shell' }

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
})

describe('useSnippetStore files', () => {
  it('asks main to write and read a snippets file', async () => {
    const api = recordingApi()
    const snippets = useSnippetStore()
    await snippets.exportAll('secret phrase')
    await snippets.importSnippets('secret phrase')
    const bundle = { snippets: [], tags: {} }
    expect([api.callsTo('exportSnippets'), api.callsTo('importSnippets')]).toEqual([
      [[{ bundle, passphrase: 'secret phrase', defaultName: 'diffbro-snippets' }]],
      [[{ passphrase: 'secret phrase' }]]
    ])
  })
})

describe('useSnippetStore, where main refuses the request itself', () => {
  it('keeps no snippet it could not seal, and says why', async () => {
    recordingApi({ sealText: REFUSE })
    const snippets = useSnippetStore()
    await expect(snippets.create(DRAFT)).resolves.toBeNull()
    expect([snippets.entries, snippets.keyError]).toEqual([[], 'bad-request'])
  })

  it('opens nothing it could not unseal, and says why', async () => {
    recordingApi({ sealText: SEAL_REPLY, openText: REFUSE })
    const snippets = useSnippetStore()
    const id = await snippets.create(DRAFT)
    await expect(snippets.load(id ?? '')).resolves.toBeNull()
    expect(snippets.keyError).toBe('bad-request')
  })
})
