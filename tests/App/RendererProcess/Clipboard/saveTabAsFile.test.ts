import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { saveTabAsFile } from '../../../../src/App/RendererProcess/Clipboard/saveTabAsFile'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import { tabContents } from '../../../../src/Modules/Tabs/renderer'
import { t } from '../../../../src/Shared/Ui/Locale/t'
import { recordingApi } from '../recordingApi'

const answering = (answer: object) => async (): Promise<object> => Promise.resolve(answer)

beforeEach(() => {
  setActivePinia(createPinia())
  tabContents.register('tab-1', () => ({
    name: 'Notes',
    content: 'kept on screen',
    language: 'plaintext',
    isSecret: false,
    snippetId: null
  }))
})
afterEach(() => {
  tabContents.unregister('tab-1')
})

describe('saving a snippet as a file where it cannot be written', () => {
  it('says so in the sidebar, and answers what main said', async () => {
    recordingApi({ exportDiffFile: answering({ ok: false, error: 'not-written' }) })
    expect(await saveTabAsFile('tab-1')).toEqual({ ok: false, error: 'not-written' })
    expect(useUiStore().sidebarNotice).toBe(t('exportNotices.notWritten'))
  })

  it('says nothing when the dialog was closed', async () => {
    recordingApi({ exportDiffFile: answering({ ok: false, error: 'cancelled' }) })
    await saveTabAsFile('tab-1')
    expect(useUiStore().sidebarNotice).toBe('')
  })
})
