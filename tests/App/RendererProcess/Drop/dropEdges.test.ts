import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { closestOf } from '../../../../src/App/RendererProcess/Drop/closestOf'
import { dragKindOf } from '../../../../src/App/RendererProcess/Drop/dragKindOf'
import { routeDrop } from '../../../../src/App/RendererProcess/Drop/routeDrop'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useFileTextDrop } from '../../../../src/App/RendererProcess/Drop/useFileTextDrop'
import { useSnippetFileDrop } from '../../../../src/App/RendererProcess/Snippets/useSnippetFileDrop'
import { useWindowFileDrop } from '../../../../src/App/RendererProcess/Drop/useWindowFileDrop'
import { ref } from 'vue'

const bare = { target: null, clientX: 0, preventDefault: (): void => undefined }

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
})
afterEach(() => {
  Reflect.deleteProperty(window, 'api')
})

describe('a target that is not an element', () => {
  it('has nothing above it', () => {
    expect([closestOf({}, '[data-side]'), closestOf(null, '[data-side]')]).toEqual([null, null])
  })
})

describe('a drag that carries no transfer', () => {
  it('is a drag of files, and nothing the window takes', () => {
    const drop = useWindowFileDrop(useDiffStore(), ref(false))
    drop.onDragEnter({ ...bare, dataTransfer: null })
    expect([dragKindOf({ ...bare, dataTransfer: null }), drop.active.value]).toEqual([
      'files',
      false
    ])
  })
})

describe('a drop whose transfer reads ids but lists no types', () => {
  it('opens nothing', async () => {
    const comparison = useDiffStore()
    const dropFiles = vi.spyOn(comparison, 'dropFiles')
    await routeDrop({ ...bare, dataTransfer: { ['getData']: () => 'one' } }, comparison)
    expect(dropFiles).not.toHaveBeenCalled()
  })
})

describe('a dropped file main read with no name or path', () => {
  it('is opened all the same, named nothing', async () => {
    Reflect.set(window, 'api', {
      ['getPathForFile']: () => '/work/a.txt',
      readFile: async () => Promise.resolve({ content: 'text' })
    })
    const read: unknown[] = []
    await useFileTextDrop((...given) => read.push(given)).onDropFile({
      dataTransfer: { files: [new File(['text'], 'a.txt')] }
    })
    const opened: string[] = []
    await useSnippetFileDrop({ openSnippet: (_draft, title) => opened.push(title) }).onDropFile({
      dataTransfer: { files: [new File(['text'], 'a.txt')] }
    })
    expect([read, opened]).toEqual([[['text', undefined, undefined]], ['']])
  })
})
