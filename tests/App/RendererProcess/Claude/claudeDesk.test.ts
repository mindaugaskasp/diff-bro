import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { claudeDesk } from '../../../../src/App/RendererProcess/Claude/claudeDesk'
import { useSnippetStore } from '../../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { useTabsStore } from '../../../../src/App/RendererProcess/Tabs/useTabsStore'
import { useVaultStore } from '../../../../src/App/RendererProcess/Vault/useVaultStore'
import { recordingApi } from '../recordingApi'

const SEAL_REPLY = async (): Promise<object> =>
  Promise.resolve({ ok: true, value: { iv: 'iv', data: 'sealed' } })
const SIDES = { left: 'a', right: 'b', leftName: 'Proposed' }
const SNIPPET = { name: 'Proposed', content: 'echo 1', language: 'shell', tags: ['claude'] }

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
})

describe('claudeDesk keeping', () => {
  it('keeps a proposed snippet in the library, and can take it back', async () => {
    recordingApi({ sealText: SEAL_REPLY })
    const savedId = await claudeDesk.keepSnippet(SNIPPET)
    const snippets = useSnippetStore()
    expect(snippets.entries.map((entry) => entry.id)).toEqual([savedId])
    claudeDesk.forgetSnippet(savedId ?? '')
    expect(snippets.entries).toEqual([])
  })

  it('keeps nothing when the library cannot seal it', async () => {
    recordingApi()
    await expect(claudeDesk.keepSnippet(SNIPPET)).resolves.toBeNull()
  })

  it('keeps a proposed comparison under its name, and can take it back', async () => {
    recordingApi({ sealText: SEAL_REPLY })
    const savedId = await claudeDesk.keepComparison('Proposed', SIDES)
    const vault = useVaultStore()
    expect(vault.entries.map((entry) => [entry.id, entry.name])).toEqual([[savedId, 'Proposed']])
    claudeDesk.forgetComparison(savedId ?? '')
    expect(vault.entries).toEqual([])
  })
})

describe('claudeDesk opening', () => {
  it('opens a proposed snippet as an unsaved draft tab', () => {
    recordingApi()
    const tabs = useTabsStore()
    tabs.init()
    const tabId = claudeDesk.openSnippetDraft(SNIPPET, 'Proposed')
    const opened = tabs.tabs.find((tab) => tab.id === tabId)
    expect(opened?.snippet?.initial).toMatchObject({
      id: null,
      initialName: 'Proposed',
      initialContent: 'echo 1',
      initialLanguage: 'shell',
      initialTags: ['claude']
    })
  })

  it('opens a proposed comparison as two pasted sides', () => {
    recordingApi()
    const tabs = useTabsStore()
    tabs.init()
    const tabId = claudeDesk.openComparison(SIDES, 'Proposed')
    const opened = tabs.tabs.find((tab) => tab.id === tabId)
    expect(opened?.snapshot).toMatchObject({ mode: 'paste', pasteLeft: 'a', pasteRight: 'b' })
  })
})
