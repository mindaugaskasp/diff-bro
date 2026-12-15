import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { type TabFields, useTabContent } from './subject'
import { freshDesk, removeMain } from '../AppComposables/desk'
import { mountFor } from '../SharedUi/harness'
import { useTabsStore } from '../../../src/App/RendererProcess/Tabs/useTabsStore'
import type { DiffTab } from '../../../src/Modules/Tabs/Domain/Tab/DiffTab'
import { tabContents } from '../../../src/Modules/Tabs/renderer'

interface Exported {
  text: string
  name: string
  format: string
}

interface ContentCase {
  tab: DiffTab
  fields: TabFields
  saveAsFile: () => Promise<unknown>
  unmount: () => void
}

const exported = vi.fn<(asked: Exported) => Promise<object>>()
const unmounts: (() => void)[] = []

function snippetTab(title: string): DiffTab {
  const tabs = useTabsStore()
  const id = tabs.openSnippet({ id: 's1' }, title)
  const tab = tabs.tabs.find((open) => open.id === id)
  if (!tab) throw new Error('the snippet tab did not open')
  return tab
}

function mountContent(editing: { id: string | null } = { id: 's1' }, title = 'Notes'): ContentCase {
  const tab = snippetTab(title)
  const fields = {
    name: ref('  Release notes  '),
    content: ref('# Notes'),
    language: ref('markdown'),
    secret: ref(false)
  }
  const { answer, unmount } = mountFor(() => useTabContent(tab, fields, editing))
  unmounts.push(unmount)
  return { tab, fields, saveAsFile: answer.saveAsFile, unmount }
}

beforeEach(() => {
  exported.mockReset()
  exported.mockResolvedValue({ ok: true, path: '/work/notes.md' })
  freshDesk({ exportDiffFile: exported })
})

afterEach(() => {
  for (const unmount of unmounts.splice(0)) unmount()
  removeMain()
})

describe('useTabContent: what the tab shows', () => {
  it('registers the tab’s name, text, language and secrecy, with its saved snippet', () => {
    const { tab } = mountContent()
    expect(tabContents.of(tab.id)).toEqual({
      name: 'Release notes',
      content: '# Notes',
      language: 'markdown',
      isSecret: false,
      snippetId: 's1'
    })
  })

  it('reads the fields as they are now', () => {
    const { tab, fields } = mountContent()
    fields.content.value = '# Changed'
    fields.language.value = 'plaintext'
    fields.secret.value = true
    expect(tabContents.of(tab.id)).toMatchObject({
      content: '# Changed',
      language: 'plaintext',
      isSecret: true
    })
  })

  it('names a tab with a blank name after its title, or nothing', () => {
    const { tab, fields } = mountContent()
    fields.name.value = '   '
    expect(tabContents.of(tab.id)?.name).toBe('Notes')
    Object.assign(tab, { title: '' })
    expect(tabContents.of(tab.id)?.name).toBe('')
  })

  it('carries the snippet id only while the tab matches what is saved', () => {
    const { tab } = mountContent()
    useTabsStore().setSnippetMeta(tab.id, { dirty: true })
    expect(tabContents.of(tab.id)?.snippetId).toBeNull()
    useTabsStore().setSnippetMeta(tab.id, { dirty: false })
    expect(tabContents.of(tab.id)?.snippetId).toBe('s1')
  })

  it('carries no snippet id for a draft never saved', () => {
    const { tab } = mountContent({ id: null })
    expect(tabContents.of(tab.id)?.snippetId).toBeNull()
  })

  it('takes text written into the tab as its content', () => {
    const { tab, fields } = mountContent()
    expect(tabContents.hasWriter(tab.id)).toBe(true)
    tabContents.fill(tab.id, 'written in')
    expect(fields.content.value).toBe('written in')
  })

  it('is no longer registered once the document goes', () => {
    const { tab, unmount } = mountContent()
    unmount()
    unmounts.length = 0
    expect(tabContents.of(tab.id)).toBeNull()
  })
})

describe('useTabContent: Save Snippet as File', () => {
  it('saves what the tab shows through main’s save dialog, and answers main’s answer', async () => {
    const { saveAsFile } = mountContent()
    expect(await saveAsFile()).toEqual({ ok: true, path: '/work/notes.md' })
    expect(exported).toHaveBeenCalledWith({
      text: '# Notes',
      name: 'Release-notes.md',
      format: 'text'
    })
  })

  it('refuses a secret snippet before main is asked', async () => {
    const { saveAsFile, fields } = mountContent()
    fields.secret.value = true
    expect(await saveAsFile()).toEqual({ error: 'secret' })
    expect(exported).not.toHaveBeenCalled()
  })
})
