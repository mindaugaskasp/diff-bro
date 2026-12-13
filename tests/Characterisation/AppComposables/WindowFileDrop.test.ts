import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useOnboardingStore } from '../../../src/App/RendererProcess/Onboarding/useOnboardingStore'
import { useShareStore } from '../../../src/App/RendererProcess/Sharing/useShareStore'
import { useVaultStore } from '../../../src/App/RendererProcess/Vault/useVaultStore'
import {
  DIFF_DRAG_TYPE,
  SAMPLE_DRAG_TYPE,
  SNIPPET_DRAG_TYPE,
  TAB_DRAG_TYPE
} from '../../../src/Modules/Snippets/renderer'
import { tabContents } from '../../../src/Modules/Tabs/renderer'
import { t } from '../../../src/Shared/Ui/Locale/t'
import { activeTab, freshDesk, installMain, pairOf, removeMain, settle } from './desk'
import { type DragPress, type DropComparison, type DropTarget, useWindowFileDrop } from './subject'

interface FakeComparison extends DropComparison {
  dropFiles: ReturnType<typeof vi.fn<(sources: readonly unknown[], side?: string | null) => void>>
  dropSnippets: ReturnType<typeof vi.fn<(ids: readonly string[], side?: string | null) => void>>
  showNotice: ReturnType<typeof vi.fn<(text: string) => void>>
}

const comparison = (): FakeComparison => ({
  dropFiles: vi.fn<(sources: readonly unknown[], side?: string | null) => void>(),
  dropSnippets: vi.fn<(ids: readonly string[], side?: string | null) => void>(),
  showNotice: vi.fn<(text: string) => void>()
})

const pathOf = (file: { path: string }): string => file.path
const readNotes = async (path: string): Promise<object> =>
  Promise.resolve({ path, name: 'notes.md', content: '# Notes' })

beforeEach(() => {
  freshDesk({ getPathForFile: pathOf })
})
afterEach(() => {
  removeMain()
})

// `target.closest(sel)` is all the composable asks of the DOM.
const targetIn = (isInRegion: boolean): DropTarget => ({
  closest: (selector) => (selector.includes('drop-region') && isInRegion ? {} : null)
})

const snippetDrop = (isInRegion: boolean): DragPress => ({
  dataTransfer: {
    types: [SNIPPET_DRAG_TYPE],
    ['getData']: () => JSON.stringify(['snip-1'])
  },
  target: targetIn(isInRegion)
})

const halves = { ['getBoundingClientRect']: (): object => ({ left: 300, width: 800 }) }
const inHalves = (selector: string): object | null => {
  if (selector.includes('drop-halves')) return halves
  return selector.includes('drop-region') ? {} : null
}
const snippetAt = (clientX: number): DragPress => ({
  ...snippetDrop(true),
  clientX,
  target: { closest: inHalves }
})

describe('useWindowFileDrop — where a snippet may be dropped', () => {
  it('ignores a snippet released outside the comparison column', async () => {
    const store = comparison()
    await useWindowFileDrop(store, ref(false)).onDrop(snippetDrop(false))
    expect(store.dropSnippets).not.toHaveBeenCalled()
  })

  it('accepts one released inside it', async () => {
    const store = comparison()
    await useWindowFileDrop(store, ref(false)).onDrop(snippetDrop(true))
    expect(store.dropSnippets).toHaveBeenCalledWith(['snip-1'], null)
  })

  it('replaces the side under the pointer when the comparison splits into halves', async () => {
    const store = comparison()
    const drop = useWindowFileDrop(store, ref(false))
    await drop.onDrop(snippetAt(320))
    await drop.onDrop(snippetAt(1080))
    expect(store.dropSnippets.mock.calls.map((call) => call[1])).toEqual(['left', 'right'])
  })

  it('clears the overlay either way, so nothing is left lit', async () => {
    const drop = useWindowFileDrop(comparison(), ref(false))
    drop.onDragEnter(snippetDrop(true))
    drop.onDragOver(snippetDrop(true))
    expect(drop.active.value).toBe(true)
    await drop.onDrop(snippetDrop(false))
    expect(drop.active.value).toBe(false)
    expect(drop.needsDiffRegion.value).toBe(false)
  })

  it('still refuses everything while a dialog owns drops', async () => {
    const store = comparison()
    await useWindowFileDrop(store, ref(true)).onDrop(snippetDrop(true))
    expect(store.dropSnippets).not.toHaveBeenCalled()
  })
})

const fileDrag = (isInRegion: boolean): DragPress => ({
  dataTransfer: { types: ['Files'] },
  target: targetIn(isInRegion)
})

describe('useWindowFileDrop — the overlay follows the pointer', () => {
  it('lights up once a snippet reaches the comparison column', () => {
    const drop = useWindowFileDrop(comparison(), ref(false))
    drop.onDragEnter(snippetDrop(false))
    expect(drop.active.value).toBe(false)
    drop.onDragOver(snippetDrop(true))
    expect(drop.active.value).toBe(true)
    expect(drop.needsDiffRegion.value).toBe(true)
  })

  it('goes dark again when the snippet leaves the column', () => {
    const drop = useWindowFileDrop(comparison(), ref(false))
    drop.onDragEnter(snippetDrop(false))
    drop.onDragOver(snippetDrop(true))
    drop.onDragOver(snippetDrop(false))
    expect(drop.active.value).toBe(false)
  })

  it('keeps the depth counter balanced, so a second drag still works', () => {
    const drop = useWindowFileDrop(comparison(), ref(false))
    const seen: boolean[] = []
    for (const pass of [1, 2]) {
      drop.onDragEnter(snippetDrop(false))
      drop.onDragOver(snippetDrop(true))
      seen.push(drop.active.value)
      drop.onDragLeave()
      seen.push(drop.active.value)
      expect(seen, `pass ${String(pass)}`).toHaveLength(pass * 2)
    }
    expect(seen).toEqual([true, false, true, false])
  })

  it('lights up for a file anywhere in the window', () => {
    const drop = useWindowFileDrop(comparison(), ref(false))
    drop.onDragEnter(fileDrag(false))
    expect(drop.active.value).toBe(true)
    expect(drop.needsDiffRegion.value).toBe(false)
  })

  it('stays dark for a drag that carries nothing it takes, or while a dialog owns drops', () => {
    const drop = useWindowFileDrop(comparison(), ref(false))
    drop.onDragEnter({ dataTransfer: { types: ['text/plain'] }, target: targetIn(true) })
    expect(drop.active.value).toBe(false)
    const suppressed = useWindowFileDrop(comparison(), ref(true))
    suppressed.onDragEnter(fileDrag(true))
    expect(suppressed.active.value).toBe(false)
  })

  it('stays lit until the last of nested enters is left', () => {
    const drop = useWindowFileDrop(comparison(), ref(false))
    drop.onDragEnter(fileDrag(false))
    drop.onDragEnter(fileDrag(false))
    drop.onDragLeave()
    expect(drop.active.value).toBe(true)
    drop.onDragLeave()
    drop.onDragLeave()
    expect(drop.active.value).toBe(false)
  })

  it('names the flavour in flight: a file, a snippet or a saved diff', () => {
    const drop = useWindowFileDrop(comparison(), ref(false))
    const kinds: string[] = []
    for (const types of [['Files'], [SNIPPET_DRAG_TYPE], [TAB_DRAG_TYPE], [DIFF_DRAG_TYPE]]) {
      drop.onDragEnter({ dataTransfer: { types }, target: targetIn(false) })
      kinds.push(drop.dragKind.value)
    }
    expect(kinds).toEqual(['files', 'snippet', 'snippet', 'diff'])
  })
})

describe('useWindowFileDrop — a cancelled drag', () => {
  it('clears the overlay on dragend', () => {
    const drop = useWindowFileDrop(comparison(), ref(false))
    drop.onDragEnter(snippetDrop(true))
    drop.onDragOver(snippetDrop(true))
    expect(drop.active.value).toBe(true)
    drop.onDragEnd()
    expect(drop.active.value).toBe(false)
    expect(drop.needsDiffRegion.value).toBe(false)
  })

  it('clears it however deeply nested the drag had gone', () => {
    const drop = useWindowFileDrop(comparison(), ref(false))
    drop.onDragEnter(snippetDrop(true))
    drop.onDragEnter(snippetDrop(true))
    drop.onDragEnter(snippetDrop(true))
    drop.onDragEnd()
    expect(drop.active.value).toBe(false)
  })
})

const diffDrop = (id: string): DragPress => ({
  dataTransfer: {
    types: [DIFF_DRAG_TYPE],
    ['getData']: () => JSON.stringify([id])
  },
  target: targetIn(true)
})

describe('useWindowFileDrop — a saved diff that will not open', () => {
  it('says so, exactly as clicking the row does', async () => {
    const store = comparison()
    await useWindowFileDrop(store, ref(false)).onDrop(diffDrop('gone-1'))
    expect(store.showNotice).toHaveBeenCalledWith(t('savedDiffRow.expiredOrUndecryptable'))
  })

  it('stays quiet when it opens, in a tab linked to it', async () => {
    const id = (await useVaultStore().save('Nightly', 1, pairOf('a.txt', 'b.txt'))) ?? ''
    const store = comparison()
    await useWindowFileDrop(store, ref(false)).onDrop(diffDrop(id))
    expect(store.showNotice).not.toHaveBeenCalled()
    expect(activeTab().entryId).toBe(id)
  })

  it('opens nothing when it is released outside the comparison column', async () => {
    const store = comparison()
    await useWindowFileDrop(store, ref(false)).onDrop({
      ...diffDrop('gone-1'),
      target: targetIn(false)
    })
    expect(store.showNotice).not.toHaveBeenCalled()
  })
})

const tabDrop = (isInRegion: boolean): DragPress => ({
  dataTransfer: { types: [TAB_DRAG_TYPE], ['getData']: () => 'tab-1' },
  target: targetIn(isInRegion)
})

const mountTab = (name: string, content: string, isSecret = false): void => {
  tabContents.register('tab-1', () => ({
    name,
    content,
    language: 'plaintext',
    isSecret,
    snippetId: null
  }))
}

describe('useWindowFileDrop — an open snippet tab', () => {
  afterEach(() => {
    tabContents.unregister('tab-1')
  })

  it("drops the tab's current text onto the comparison", async () => {
    mountTab('Notes', 'now')
    const store = comparison()
    await useWindowFileDrop(store, ref(false)).onDrop(tabDrop(true))
    expect(store.dropFiles).toHaveBeenCalledWith(
      [{ path: null, name: 'Notes', content: 'now', snippetId: null }],
      null
    )
  })

  it('ignores it outside the comparison column', async () => {
    mountTab('N', 'x')
    const store = comparison()
    await useWindowFileDrop(store, ref(false)).onDrop(tabDrop(false))
    expect(store.dropFiles).not.toHaveBeenCalled()
  })

  it('drops nothing of a secret tab, nor reads its tab as a file', async () => {
    mountTab('Keys', 'hunter2', true)
    const store = comparison()
    await useWindowFileDrop(store, ref(false)).onDrop({
      ...tabDrop(true),
      dataTransfer: { types: [TAB_DRAG_TYPE, 'Files'], ['getData']: () => 'tab-1', files: [{}] }
    })
    expect([store.dropFiles.mock.calls, store.dropSnippets.mock.calls]).toEqual([[], []])
  })
})

const sampleDrag = (isInRegion: boolean): DragPress => ({
  dataTransfer: { types: [SAMPLE_DRAG_TYPE], files: [], ['getData']: () => 'core' },
  target: targetIn(isInRegion)
})

describe('useWindowFileDrop — the tour’s sample chips', () => {
  it('lights the window up like a file drag', () => {
    const drop = useWindowFileDrop(comparison(), ref(false))
    drop.onDragEnter(sampleDrag(false))
    expect(drop.active.value).toBe(true)
    expect(drop.needsDiffRegion.value).toBe(false)
  })

  it('loads the sample pair wherever it lands, and reads no file', async () => {
    const loadSample = vi.spyOn(useOnboardingStore(), 'loadSample').mockResolvedValue()
    const store = comparison()
    await useWindowFileDrop(store, ref(false)).onDrop(sampleDrag(false))
    expect(loadSample).toHaveBeenCalledOnce()
    expect(store.dropFiles).not.toHaveBeenCalled()
  })

  it('stands down while a dialog owns drops', async () => {
    const loadSample = vi.spyOn(useOnboardingStore(), 'loadSample').mockResolvedValue()
    await useWindowFileDrop(comparison(), ref(true)).onDrop(sampleDrag(true))
    expect(loadSample).not.toHaveBeenCalled()
  })
})

const filesDrop = (paths: string[], target: DropTarget = targetIn(false)): DragPress => ({
  dataTransfer: { types: ['Files'], files: paths.map((path) => ({ path })) },
  target
})

const onSide = (side: string): DropTarget => ({
  closest: (selector) => (selector.includes('data-side') ? { dataset: { side } } : null)
})

describe('useWindowFileDrop — files', () => {
  it('compares two files dropped anywhere in the window', async () => {
    const store = comparison()
    await useWindowFileDrop(store, ref(false)).onDrop(filesDrop(['/work/a.txt', '/work/b.txt']))
    expect(store.dropFiles).toHaveBeenCalledWith(['/work/a.txt', '/work/b.txt'], null)
  })

  it('puts a file dropped on a pane label on that side', async () => {
    const store = comparison()
    await useWindowFileDrop(store, ref(false)).onDrop(filesDrop(['/work/a.txt'], onSide('right')))
    expect(store.dropFiles).toHaveBeenCalledWith(['/work/a.txt'], 'right')
  })

  it('compares a single file when one side is already loaded', async () => {
    const store = { ...comparison(), left: { name: 'x' } }
    await useWindowFileDrop(store, ref(false)).onDrop(filesDrop(['/work/a.txt']))
    expect(store.dropFiles).toHaveBeenCalledWith(['/work/a.txt'], null)
  })

  it('opens one file dropped on an empty window the way Open with does: as a snippet', async () => {
    installMain({ getPathForFile: pathOf, readFile: readNotes })
    const store = comparison()
    await useWindowFileDrop(store, ref(false)).onDrop(filesDrop(['/work/notes.md']))
    await settle()
    expect(store.dropFiles).not.toHaveBeenCalled()
    expect(activeTab()).toMatchObject({ kind: 'snippet' })
  })

  it('hands a dropped key and a sealed diff to their own flows', async () => {
    const share = useShareStore()
    const keys = vi.spyOn(share, 'receiveDroppedKey').mockResolvedValue()
    const diffs = vi.spyOn(share, 'receiveDroppedDiff').mockResolvedValue()
    const store = comparison()
    const drop = useWindowFileDrop(store, ref(false))
    await drop.onDrop(filesDrop(['/work/a.txt', '/work/Ada.DIFFBROKEY']))
    await drop.onDrop(filesDrop(['/work/from-ada.diffbro', '/work/b.txt']))
    expect([keys.mock.calls, diffs.mock.calls]).toEqual([
      [['/work/Ada.DIFFBROKEY']],
      [['/work/from-ada.diffbro']]
    ])
    expect(store.dropFiles).not.toHaveBeenCalled()
  })

  it('drops nothing when no dropped file has a path', async () => {
    const store = comparison()
    await useWindowFileDrop(store, ref(false)).onDrop(filesDrop(['']))
    expect(store.dropFiles).not.toHaveBeenCalled()
  })
})

type Prevented = ReturnType<typeof vi.fn<() => void>>

const pressOf = (types: string[]): DragPress & { preventDefault: Prevented } => ({
  dataTransfer: { types },
  target: targetIn(false),
  preventDefault: vi.fn<() => void>()
})

describe('useWindowFileDrop — the handlers the window binds', () => {
  it('keeps the browser off enter, over and drop, and leaves leave and end alone', async () => {
    const { handlers } = useWindowFileDrop(comparison(), ref(false))
    const enter = pressOf(['text/plain'])
    const over = pressOf(['text/plain'])
    const leave = pressOf(['text/plain'])
    const end = pressOf(['text/plain'])
    const released = pressOf(['text/plain'])
    handlers.dragenter(enter)
    handlers.dragover(over)
    handlers.dragleave(leave)
    handlers.dragend(end)
    await handlers.drop(released)
    expect(
      [enter, over, leave, end, released].map((press) => press.preventDefault.mock.calls.length)
    ).toEqual([1, 1, 0, 0, 1])
  })

  it('lights the overlay through its enter, as the bound one is', () => {
    const drop = useWindowFileDrop(comparison(), ref(false))
    drop.handlers.dragenter(pressOf(['Files']))
    expect(drop.active.value).toBe(true)
  })
})
