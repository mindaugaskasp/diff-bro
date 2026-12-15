import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import {
  comparisonDesk,
  fillDesk,
  rowDesk,
  sidebarDesk
} from '../../../../src/App/RendererProcess/Snippets/snippetDesks'
import { useSettingsStore } from '../../../../src/App/RendererProcess/Settings/useSettingsStore'
import { useVaultStore } from '../../../../src/App/RendererProcess/Vault/useVaultStore'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import { recordingApi } from '../recordingApi'

const SEAL_REPLY = async (): Promise<object> =>
  Promise.resolve({ ok: true, value: { iv: 'iv', data: 'sealed' } })
const COPY_REPLY = async (): Promise<object> => Promise.resolve({ ok: true })
const CLAUDE_URL = 'https://claude.ai/chat/abc'
const SIDE = { path: null, name: 'note', content: 'echo 1', snippetId: 'snippet-1' }

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
})

describe('sidebarDesk', () => {
  it('reads the saved diffs tags and keeps the sidebar own', async () => {
    recordingApi({ sealText: SEAL_REPLY })
    await useVaultStore().save('one', null, {}, ['work'])
    sidebarDesk.setSidebarTags(['work'])
    expect([sidebarDesk.diffTags(), sidebarDesk.sidebarTags()]).toEqual([[['work']], ['work']])
  })
})

describe('fillDesk', () => {
  it('reads the fill preferences and the app language', () => {
    useUiStore().prefillFillDates = true
    expect([fillDesk.shouldPrefillDates(), fillDesk.locale()]).toEqual([
      true,
      useSettingsStore().activeLocale
    ])
  })

  it('copies the filled text, says so, and notes the snippet filled', async () => {
    const api = recordingApi({ copyText: COPY_REPLY })
    await fillDesk.copyText('filled')
    fillDesk.showNotice('Copied')
    fillDesk.noteFill('snippet-1')
    expect(api.callsTo('copyText')).toEqual([['filled']])
    expect([useDiffStore().notice, useUiStore().lastSnippetFill]).toEqual([
      'Copied',
      { snippetId: 'snippet-1' }
    ])
  })
})

describe('rowDesk', () => {
  it('answers whether the copy and the link went through', async () => {
    recordingApi({
      copyText: COPY_REPLY,
      openLink: async () => Promise.resolve({ error: 'refused' })
    })
    expect([await rowDesk.isCopied('text'), await rowDesk.isLinkOpened('https://x')]).toEqual([
      true,
      false
    ])
  })

  it('opens a Claude link it finds in the snippet', async () => {
    const api = recordingApi({ openLink: async () => Promise.resolve({ ok: true }) })
    const link = rowDesk.claudeLinkIn(`see ${CLAUDE_URL}`)
    await rowDesk.openClaudeLink(link ?? '')
    expect(await rowDesk.isLinkOpened('https://x')).toBe(true)
    expect(api.callsTo('openClaudeLink')).toEqual([[CLAUDE_URL]])
  })

  it('shows notices and diagrams where the row is', () => {
    rowDesk.showNotice('Saved')
    rowDesk.showSidebarNotice('Moved')
    rowDesk.openMermaid('flow', 'graph TD')
    const rows = useUiStore()
    expect([useDiffStore().notice, rows.sidebarNotice, rows.mermaidView?.code]).toEqual([
      'Saved',
      'Moved',
      'graph TD'
    ])
  })
})

describe('comparisonDesk', () => {
  it('names the snippet a side came from, and none for an empty side', () => {
    comparisonDesk.receive('left', SIDE)
    expect([comparisonDesk.snippetIdOf('left'), comparisonDesk.snippetIdOf('right')]).toEqual([
      'snippet-1',
      null
    ])
  })
})
