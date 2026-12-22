import { afterEach, describe, expect, it, vi } from 'vitest'
import { type App, type Ref, type VNode, createApp, h, nextTick, ref } from 'vue'
import type { RowViewport } from '../../../../src/Shared/Ui/Row/RowViewport'
import { useRowViewport } from '../../../../src/Shared/Ui/Row/useRowViewport'

interface Watched {
  readonly viewport: RowViewport
  readonly box: HTMLElement
  readonly tree: Ref<HTMLElement | null>
  readonly observed: Element[]
  readonly resize: () => void
  readonly isObserving: () => boolean
  readonly unmount: () => void
}

interface Arranged {
  readonly isScrolling?: boolean
  readonly hasObserver?: boolean
}

const BOX = { top: 90, height: 500, width: 280 }

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.body.replaceChildren()
  document.documentElement.style.removeProperty('--row-h-2')
})

function stubObserver(observed: Element[]): { resize: () => void; isOn: boolean } {
  const watching = { resize: (): void => undefined, isOn: false }
  vi.stubGlobal('ResizeObserver', function observer(resize: () => void): object {
    watching.resize = resize
    return {
      observe: (target: Element): void => {
        watching.isOn = true
        observed.push(target)
      },
      disconnect: (): void => {
        watching.isOn = false
      }
    }
  })
  return watching
}

// A box, a section inside it and the tree inside that, as the sidebar nests them.
function nestedTree(overflowY: string): { box: HTMLElement; rows: HTMLElement } {
  const box = document.createElement('div')
  const rows = document.createElement('ul')
  const section = document.createElement('section')
  box.style.overflowY = overflowY
  box.append(section)
  section.append(rows)
  document.body.append(box)
  vi.spyOn(box, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, BOX.top, BOX.width, 0))
  vi.spyOn(box, 'clientHeight', 'get').mockReturnValue(BOX.height)
  vi.spyOn(rows, 'clientWidth', 'get').mockReturnValue(BOX.width)
  return { box, rows }
}

function viewportOver(tree: Ref<HTMLElement | null>): { viewport: RowViewport; app: App } {
  const seen: { viewport: RowViewport | null } = { viewport: null }
  const app = createApp({
    setup(): () => VNode {
      seen.viewport = useRowViewport(tree)
      return () => h('div')
    }
  })
  app.mount(document.createElement('div'))
  if (!seen.viewport) throw new Error('the composable never ran')
  return { viewport: seen.viewport, app }
}

function watchTree({ isScrolling = true, hasObserver = true }: Arranged = {}): Watched {
  const observed: Element[] = []
  const watching = stubObserver(observed)
  if (!hasObserver) vi.stubGlobal('ResizeObserver', undefined)
  const { box, rows } = nestedTree(isScrolling ? 'auto' : 'visible')
  const tree = ref<HTMLElement | null>(rows)
  const { viewport, app } = viewportOver(tree)
  return {
    viewport,
    box,
    tree,
    observed,
    resize: (): void => {
      watching.resize()
    },
    isObserving: () => watching.isOn,
    unmount: (): void => {
      app.unmount()
    }
  }
}

const readingOf = ({ frame, rowHeight, width }: RowViewport): unknown[] => [
  frame.value,
  rowHeight.value,
  width.value
]

describe('the box a tree of lists scrolls in', () => {
  it('is measured once the tree is drawn: where it stands, a row’s height, the lists’ width', () => {
    document.documentElement.style.setProperty('--row-h-2', '42px')
    const { viewport } = watchTree()
    expect(readingOf(viewport)).toEqual([{ top: 90, height: 500 }, 42, 280])
  })

  it('has no row height where the token is not set', () => {
    expect(watchTree().viewport.rowHeight.value).toBe(0)
  })

  it('is measured again at every scroll, as a new frame', () => {
    const { viewport, box } = watchTree()
    const before = viewport.frame.value
    box.dispatchEvent(new Event('scroll'))
    expect(viewport.frame.value).toEqual(before)
    expect(viewport.frame.value).not.toBe(before)
  })

  it('watches the tree and everything around it up to the box, with one observer', () => {
    const { viewport, box, observed, resize } = watchTree()
    expect(observed.map((element) => element.tagName)).toEqual(['UL', 'SECTION', 'DIV'])
    const before = viewport.frame.value
    vi.spyOn(box, 'clientHeight', 'get').mockReturnValue(300)
    resize()
    expect([before?.height, viewport.frame.value?.height]).toEqual([500, 300])
  })

  it('lets go of the box when the tree goes, and when the component does', async () => {
    const first = watchTree()
    first.tree.value = null
    await nextTick()
    const before = first.viewport.frame.value
    first.box.dispatchEvent(new Event('scroll'))
    expect([first.isObserving(), first.viewport.frame.value]).toEqual([false, before])
    const second = watchTree()
    second.unmount()
    expect(second.isObserving()).toBe(false)
  })

  it('measures nothing for a tree that no box scrolls', () => {
    const { viewport, observed } = watchTree({ isScrolling: false })
    expect([readingOf(viewport), observed]).toEqual([[null, 0, 0], []])
  })

  it('still follows the scroll where nothing reports a resize', () => {
    const { viewport, box, observed } = watchTree({ hasObserver: false })
    const before = viewport.frame.value
    box.dispatchEvent(new Event('scroll'))
    expect([observed, viewport.frame.value === before]).toEqual([[], false])
  })
})
