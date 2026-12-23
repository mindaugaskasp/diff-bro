import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../../src/App/RendererProcess/App.vue'
import { useDiffStore } from '../../../src/App/RendererProcess/Comparison/useDiffStore'
import { usePasteToCompareStore } from '../../../src/App/RendererProcess/Comparison/usePasteToCompareStore'
import { useImageExportStore } from '../../../src/App/RendererProcess/ImageExport/useImageExportStore'
import { useMergeStore } from '../../../src/App/RendererProcess/Merge/useMergeStore'
import { useSettingsStore } from '../../../src/App/RendererProcess/Settings/useSettingsStore'
import { useTabsStore } from '../../../src/App/RendererProcess/Tabs/useTabsStore'
import { useVaultStore } from '../../../src/App/RendererProcess/Vault/useVaultStore'
import { useUiStore } from '../../../src/App/RendererProcess/Window/useUiStore'
import { monaco } from '../../Characterisation/Editor/fakeMonaco'
import { mountComponent } from '../../Shared/Ui/mountComponent'
import { savedDiffOf } from './Vault/savedDiffOf'
import { scrollingRows, stopScrollingRows } from './Vault/sectionHarness'
import { answeringApi } from './Window/answeringApi'

// The view is under test, not the window's Monaco setup.
vi.mock('../../../src/App/RendererProcess/Editor/monacoReady', () => ({
  monacoReady: async (): Promise<void> => Promise.resolve()
}))

vi.mock('monaco-editor', async (importOriginal) => {
  const fake = await import('./appMonaco')
  return fake.appMonacoModule(await importOriginal())
})

vi.mock('../../../src/App/RendererProcess/Comparison/loadMermaid', () => ({
  loadMermaid: (): Promise<object> =>
    Promise.resolve({
      initialize: (): void => undefined,
      render: (): Promise<{ svg: string }> => Promise.resolve({ svg: '<svg></svg>' })
    })
}))

// Loaded ahead, as the window's idle warm-up would, so a lazy view lands in a settle.
await Promise.all([
  import('../../../src/App/RendererProcess/Comparison/ComparisonViewers.vue'),
  import('../../../src/App/RendererProcess/Merge/MergeMergeView.vue'),
  import('../../../src/App/RendererProcess/Snippets/SnippetDocument.vue'),
  import('../../../src/App/RendererProcess/ImageExport/SnippetShotStage.vue')
])

type Shown = ReturnType<typeof mountComponent>
type Side = Readonly<Record<string, unknown>>

const DIFF_DRAG = 'application/x-diffbro-diff'
const SNIPPET_DRAG = 'application/x-diffbro-snippet'
const LOCK = (version: string): string =>
  JSON.stringify({
    name: 'app',
    lockfileVersion: 3,
    packages: { '': { name: 'app' }, 'node_modules/left-pad': { version } }
  })

// jsdom lays nothing out, so nothing is ever resized.
class QuietObserver {
  private readonly watched = new Set<Element>()

  public observe(target: Element): void {
    this.watched.add(target)
  }

  public unobserve(target: Element): void {
    this.watched.delete(target)
  }

  public disconnect(): void {
    this.watched.clear()
  }
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', QuietObserver)
  scrollingRows()
})
afterEach(() => {
  vi.unstubAllGlobals()
  stopScrollingRows()
})

async function mountApp(answers: Partial<Window['api']> = {}): Promise<Shown> {
  const mounted = mountComponent(App, {}, { api: answeringApi(answers) })
  await mounted.settle()
  return mounted
}

async function compare(mounted: Shown, left: Side | null, right: Side | null): Promise<void> {
  Object.assign(useDiffStore(), { left, right })
  await mounted.settle()
}

const hasShown = (mounted: Shown, selector: string): boolean =>
  mounted.root.querySelector(selector) !== null

const text = (name: string, content: string): Side => ({ name, content })

const streamedSide = (name: string): Side => ({
  kind: 'streamed',
  name,
  path: `/${name}`,
  size: 1
})
const STREAM = {
  token: 'one',
  runs: Int32Array.from([1, 0, 1, 0, 1, 0, 1, 1, 1, 1]),
  additions: 1,
  deletions: 1,
  isApproximate: false,
  leftLines: 2,
  rightLines: 2,
  isTruncated: false,
  maxLines: 2_000_000
}

// The tab in front becomes a saved diff that Ana sent.
function receiveOpenDiff(): void {
  useVaultStore().entries = [savedDiffOf('r1', { from: 'Ana' })]
  Object.assign(useTabsStore().activeTab ?? {}, { entryId: 'r1' })
}

const workbook = (name: string): Side => ({ kind: 'spreadsheet', name, sheets: [] })
const lockfile = (version: string): Side => text('package-lock.json', LOCK(version))

describe('App', () => {
  it('starts on the start surface under its menu bar, then tells main the session is back', async () => {
    let readies = 0
    const mounted = await mountApp({
      cliReady: (): void => {
        readies += 1
      }
    })
    expect(hasShown(mounted, '.start-surface')).toBe(true)
    expect(hasShown(mounted, '.menubar')).toBe(true)
    expect(hasShown(mounted, 'main.content[data-drop-halves]')).toBe(false)
    expect(readies).toBe(1)
  })

  it('drops the menu bar while presenting', async () => {
    const mounted = await mountApp()
    useUiStore().presenting = true
    await mounted.settle()
    expect(hasShown(mounted, '.app.presenting')).toBe(true)
    expect(hasShown(mounted, '.menubar')).toBe(false)
  })

  it.each(['left', 'right'] as const)(
    'stacks the tabs in a column on the %s once asked',
    async (side) => {
      const mounted = await mountApp()
      await compare(mounted, { name: 'a.txt', content: 'one' }, { name: 'b.txt', content: 'two' })
      expect(hasShown(mounted, '.tab-column')).toBe(false)
      useSettingsStore().tabPlacement = side
      await mounted.settle()
      expect(hasShown(mounted, `.tab-column.${side}`)).toBe(true)
      expect(hasShown(mounted, '.topbar .diff-tabs')).toBe(false)
    }
  )

  it('runs the nyan lane on its theme', async () => {
    const mounted = await mountApp()
    useSettingsStore().theme = 'nyan'
    await mounted.settle()
    expect(hasShown(mounted, '.nyan-lane')).toBe(true)
  })

  it('rains the matrix over an empty comparison, but not over pasted text', async () => {
    const mounted = await mountApp()
    useSettingsStore().theme = 'matrix'
    await mounted.settle()
    expect(hasShown(mounted, '.matrix-rain')).toBe(true)
    useDiffStore().mode = 'paste'
    await mounted.settle()
    expect(hasShown(mounted, '.matrix-rain')).toBe(false)
    expect(hasShown(mounted, '.paste')).toBe(true)
  })

  it('stops the rain once both sides are loaded', async () => {
    const mounted = await mountApp()
    useSettingsStore().theme = 'matrix'
    await compare(mounted, text('a.txt', 'a'), text('b.txt', 'b'))
    expect(hasShown(mounted, '.matrix-rain')).toBe(false)
  })
})

describe('App, leaving', () => {
  it('stops the session writer, so a write it held back never runs after it', async () => {
    vi.useFakeTimers()
    try {
      const mounted = await mountApp()
      const tabs = useTabsStore()
      const save = vi.spyOn(tabs, 'saveSession')
      tabs.newUntitledTab()
      await mounted.settle()
      mounted.unmount()
      await vi.advanceTimersByTimeAsync(2000)
      expect(save).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('App, the comparison', () => {
  it('waits for the right side with the left loaded, and asks main for it', async () => {
    const asked: string[] = []
    const mounted = await mountApp({
      openFile: (kind): Promise<null> => {
        asked.push(kind)
        return Promise.resolve(null)
      }
    })
    await compare(mounted, text('old.txt', 'a'), null)
    expect(mounted.find('.wait-pane.open').dataset['tour']).toBe('pane-right')
    mounted.find('.wait-slot.open').click()
    await mounted.settle()
    expect(asked).toEqual(['right'])
  })

  it('says a first file is being read in place of the start surface', async () => {
    const mounted = await mountApp()
    useDiffStore().readingSide = 'left'
    await mounted.settle()
    expect(mounted.find('.pane-status').textContent).toBe('Reading…')
    expect(hasShown(mounted, '.start-surface')).toBe(false)
  })

  it('waits for the left side with the right loaded', async () => {
    const mounted = await mountApp()
    await compare(mounted, null, { name: 'new.bin' })
    expect(mounted.find('.wait-pane.open').dataset['tour']).toBe('pane-left')
    expect(mounted.find('.wait-name').textContent).toBe('new.bin')
  })

  it('compares two texts in the diff editor, and takes a drop on either half', async () => {
    const mounted = await mountApp()
    await compare(mounted, text('a.txt', 'a'), text('b.txt', 'b'))
    expect(hasShown(mounted, '.diff-viewer')).toBe(true)
    expect(hasShown(mounted, 'main.content[data-drop-halves]')).toBe(true)
  })

  it('compares two files too large to hold by streaming them', async () => {
    const mounted = await mountApp()
    await compare(mounted, streamedSide('a.log'), streamedSide('b.log'))
    expect(hasShown(mounted, '.stream-viewer')).toBe(true)
  })

  it('names who sent a received diff in the band under it, and no one under your own', async () => {
    const mounted = await mountApp()
    await compare(mounted, text('a.txt', 'a'), text('b.txt', 'b'))
    useDiffStore().showStats({ additions: 1, deletions: 1 })
    await mounted.settle()
    expect(hasShown(mounted, '.status-band')).toBe(true)
    expect(hasShown(mounted, '.received-sender')).toBe(false)
    receiveOpenDiff()
    await mounted.settle()
    expect(mounted.find('.status-band .received-sender').textContent).toBe('from Ana')
  })

  it('names the sender under a received diff that is streamed too', async () => {
    const mounted = await mountApp({
      openStream: async () => Promise.resolve({ ok: true, value: STREAM }),
      streamedLines: async () => Promise.resolve({ ok: true, value: [] }),
      closeStream: async () => Promise.resolve({ ok: true, value: null })
    })
    receiveOpenDiff()
    await compare(mounted, streamedSide('a.log'), streamedSide('b.log'))
    await mounted.settle()
    expect(mounted.find('.status-band .received-sender').textContent).toBe('from Ana')
  })

  it('compares two workbooks as grids, with the panes named over the grid', async () => {
    const mounted = await mountApp()
    await compare(mounted, workbook('a.xlsx'), workbook('b.xlsx'))
    expect(hasShown(mounted, '.sheet-viewer')).toBe(true)
  })

  it('compares two diagrams as pictures', async () => {
    const mounted = await mountApp()
    useDiffStore().semanticView = true
    await compare(mounted, text('a.mmd', 'graph TD\n A-->B'), text('b.mmd', 'graph TD\n A-->C'))
    expect(hasShown(mounted, '.dgv')).toBe(true)
  })

  it('compares two lockfiles by their dependencies', async () => {
    const mounted = await mountApp()
    useDiffStore().semanticView = true
    await compare(mounted, lockfile('1.0.0'), lockfile('1.1.0'))
    expect(hasShown(mounted, '.deps-bar')).toBe(true)
  })

  it('compares two JSON files as trees', async () => {
    const mounted = await mountApp()
    useDiffStore().semanticView = true
    await compare(mounted, text('a.json', '{"a":1}'), text('b.json', '{"a":2}'))
    expect(hasShown(mounted, '.structure-diff')).toBe(true)
  })

  it('shows a merge in place of the comparison', async () => {
    const mounted = await mountApp()
    Object.assign(useMergeStore(), { isOpen: true, fileName: 'a.ts' })
    await mounted.settle()
    expect(mounted.find('.merge-file').textContent).toBe('a.ts')
    expect(hasShown(mounted, '.start-surface')).toBe(false)
  })

  it('shows the snippet in front in place of the comparison', async () => {
    const mounted = await mountApp()
    useTabsStore().openSnippet({ id: null }, 'draft')
    await mounted.settle()
    expect(hasShown(mounted, '.start-surface')).toBe(false)
  })

  it('keeps a text comparison hidden behind a snippet in front, and shows it again', async () => {
    const mounted = await mountApp()
    await compare(mounted, text('a.txt', 'a'), text('b.txt', 'b'))
    const viewer = mounted.find('.diff-viewer')
    const tabs = useTabsStore()
    const comparisonTab = tabs.activeId
    tabs.openSnippet({ id: null }, 'draft')
    await mounted.settle()
    expect([mounted.find('.diff-viewer'), viewer.style.display]).toEqual([viewer, 'none'])
    tabs.activate(comparisonTab ?? '')
    await mounted.settle()
    expect([mounted.find('.diff-viewer'), viewer.style.display]).toEqual([viewer, ''])
    expect(monaco.diffEditors.at(-1)?.layouts).toBe(1)
  })

  it('shows the comparison’s notice in a live region that was there before it', async () => {
    const mounted = await mountApp()
    const region = mounted.find('.content > [role="status"]')
    expect(region.getAttribute('aria-live')).toBe('polite')
    useDiffStore().notice = 'Saved'
    await mounted.settle()
    expect(mounted.find('.content > [role="status"]')).toBe(region)
    expect(region.querySelector('.notice')?.textContent.trim()).toBe('Saved')
  })

  it('stages a diagram snippet for its picture, drawn by Mermaid', async () => {
    const mounted = await mountApp()
    useImageExportStore().snippetStage = {
      name: 'flow',
      language: 'mermaid',
      code: 'graph TD\n A-->B',
      isReady: false,
      hasFailed: false
    }
    await mounted.settle()
    expect(hasShown(mounted, '.snippet-shot .mermaid-diagram')).toBe(true)
  })
})

function dragEvent(type: string, types: readonly string[]): Event {
  const dragged = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(dragged, 'dataTransfer', { value: { types, files: [] } })
  return dragged
}

async function dragOver(mounted: Shown, types: readonly string[]): Promise<string[]> {
  mounted.find('.app').dispatchEvent(dragEvent('dragenter', types))
  mounted.find('main.content').dispatchEvent(dragEvent('dragover', types))
  await mounted.settle()
  return mounted.findAll('.drop-card').map((card) => card.textContent.trim())
}

describe('App, dragging', () => {
  it('offers the whole window for files', async () => {
    const mounted = await mountApp()
    expect(await dragOver(mounted, ['Files'])).toEqual(['Drop up to two files to compare'])
    expect(hasShown(mounted, '.drop-overlay.in-pane')).toBe(false)
  })

  it('offers the comparison pane for a diff or a snippet', async () => {
    const mounted = await mountApp()
    expect(await dragOver(mounted, [DIFF_DRAG])).toEqual(['Drop to open this comparison'])
    mounted.find('.app').dispatchEvent(dragEvent('dragend', []))
    expect(await dragOver(mounted, [SNIPPET_DRAG])).toEqual(['Drop a snippet to compare'])
  })

  it.each([
    ['a snippet is in front', (): void => void useTabsStore().openSnippet({ id: null }, 'draft')],
    ['a tool is open', (): void => void Object.assign(useUiStore(), { textTool: 'base64' })],
    [
      'text is being encrypted',
      (): void => void Object.assign(useUiStore(), { showCryptDialog: true })
    ],
    ['text is being pasted', (): void => void Object.assign(useDiffStore(), { mode: 'paste' })]
  ])('stands down while %s', async (_case, seed) => {
    const mounted = await mountApp()
    seed()
    await mounted.settle()
    expect(await dragOver(mounted, ['Files'])).toEqual([])
  })
})

describe('App, pasting', () => {
  it('asks before comparing pasted text', async () => {
    const mounted = await mountApp({
      readClipboardFiles: (): Promise<null[]> => Promise.resolve([])
    })
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'v', ctrlKey: true }))
    await mounted.settle()
    expect(usePasteToCompareStore().prompt).toBe('enter')
  })
})
