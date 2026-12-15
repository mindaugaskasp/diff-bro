import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive, ref } from 'vue'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useSnippetCompare } from '../../../../src/App/RendererProcess/Snippets/useSnippetCompare'

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('whether a snippet document can be compared', () => {
  it.each([
    { id: 's1', openedPath: undefined, isSecret: false, canCompare: true },
    { id: null, openedPath: '/work/a.txt', isSecret: false, canCompare: true },
    { id: null, openedPath: undefined, isSecret: false, canCompare: false },
    { id: 's1', openedPath: undefined, isSecret: true, canCompare: false }
  ])('with id $id, path $openedPath and secret $isSecret: $canCompare', (opened) => {
    const compare = useSnippetCompare(
      { id: opened.id, openedPath: opened.openedPath },
      ref(opened.isSecret)
    )
    expect(compare.canCompare.value).toBe(opened.canCompare)
  })

  it('follows the snippet as a first save gives it an id', () => {
    const editing = reactive<{ id: string | null }>({ id: null })
    const compare = useSnippetCompare(editing, ref(false))
    editing.id = 's1'
    expect(compare.canCompare.value).toBe(true)
  })
})

describe('comparing a snippet document', () => {
  it('drops a saved snippet on the left', async () => {
    const dropSnippets = vi.spyOn(useDiffStore(), 'dropSnippets').mockResolvedValue()
    await useSnippetCompare({ id: 's1' }, ref(false)).compareWith()
    expect(dropSnippets).toHaveBeenCalledWith(['s1'], 'left')
  })

  it('drops the file an unsaved one was opened from on the left', async () => {
    const drop = vi.spyOn(useDiffStore(), 'drop').mockResolvedValue()
    await useSnippetCompare({ id: null, openedPath: '/work/a.txt' }, ref(false)).compareWith()
    expect(drop).toHaveBeenCalledWith('left', '/work/a.txt')
  })

  it('drops no path when there is none', async () => {
    const drop = vi.spyOn(useDiffStore(), 'drop').mockResolvedValue()
    await useSnippetCompare({ id: null }, ref(false)).compareWith()
    expect(drop).toHaveBeenCalledWith('left', '')
  })
})
