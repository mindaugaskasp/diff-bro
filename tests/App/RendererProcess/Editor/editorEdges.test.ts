import * as monaco from 'monaco-editor'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { draftFieldsOf } from '../../../../src/App/RendererProcess/Snippets/Draft/draftFieldsOf'
import { setEditorLanguage } from '../../../../src/App/RendererProcess/Editor/setEditorLanguage'
import { useEditorText } from '../../../../src/App/RendererProcess/Editor/useEditorText'
import { useMonacoInput } from '../../../../src/App/RendererProcess/Editor/useMonacoInput'
import { useSnippetDraft } from '../../../../src/App/RendererProcess/Snippets/Draft/useSnippetDraft'
import { useSnippetStore } from '../../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import { mountedIn } from '../../../Shared/Ui/mountedIn'

const sealText = async ({ plaintext }: { plaintext: string }): Promise<object> =>
  Promise.resolve({ ok: true, value: { iv: 'iv', data: plaintext } })

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  Reflect.set(window, 'api', { sealText: sealText })
})
afterEach(() => {
  Reflect.deleteProperty(window, 'api')
})

describe('an editor with no model yet', () => {
  it('is given no language, and no indent', () => {
    const setModelLanguage = vi.fn()
    Reflect.set(monaco.editor, 'setModelLanguage', setModelLanguage)
    const getModel = vi.fn(() => null)
    setEditorLanguage({ getModel }, 'json')
    Reflect.deleteProperty(monaco.editor, 'setModelLanguage')
    expect(setModelLanguage).not.toHaveBeenCalled()
    expect(getModel).toHaveBeenCalledTimes(2)
  })
})

describe('the code zoom changed before any editor is attached', () => {
  it('sizes nothing', async () => {
    useEditorText()
    useUiStore().diffZoom = 1.5
    await nextTick()
    expect(useUiStore().diffZoom).toBe(1.5)
  })
})

describe('an input with no container and no read-only switch', () => {
  it('makes no editor, whatever its language becomes', async () => {
    const language = ref('json')
    const { answer, unmount } = mountedIn(() =>
      useMonacoInput({ container: ref(null), content: ref('{}'), language })
    )
    language.value = 'yaml'
    await nextTick()
    expect([answer.ready.value, answer.editorInstance()]).toEqual([false, null])
    unmount()
  })
})

describe('a stored snippet with no language, whose text cannot be opened', () => {
  it('opens on auto, and empty', async () => {
    const snippets = useSnippetStore()
    const id = await snippets.create({ name: 'n', content: 'c' })
    const entry = snippets.entries.find((kept) => kept.id === id)
    if (entry) Reflect.deleteProperty(entry, 'language')
    vi.spyOn(snippets, 'load').mockResolvedValue(null)
    expect(entry && draftFieldsOf({ id }, entry).language).toBe('auto')
    const draft = useSnippetDraft({ editing: { id }, onClose: vi.fn(), onSaved: vi.fn() })
    await nextTick()
    await nextTick()
    expect(draft.content.value).toBe('')
  })
})
