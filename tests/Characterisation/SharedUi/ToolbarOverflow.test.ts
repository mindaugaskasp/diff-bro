import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type Ref, nextTick, ref } from 'vue'
import { mountFor } from './harness'
import { type BarRow, type ToolbarOverflow, useToolbarOverflow } from './subject'

// jsdom lays nothing out and resolves no custom property, so every measurement is
// stated explicitly — both the boxes and the two style values the composable
// reads off the size scale. These tests fix the arithmetic's INPUTS.
interface StyleStub {
  columnGap: string
  minWidth?: string
  ['getPropertyValue']: (property: string) => string
}

const STYLES = new WeakMap<Element, StyleStub>()

beforeEach(() => {
  const real = window.getComputedStyle.bind(window)
  vi.stubGlobal(
    'getComputedStyle',
    (element: Element): StyleStub | CSSStyleDeclaration => STYLES.get(element) ?? real(element)
  )
})

const withStyle = <TElement extends Element>(
  element: TElement,
  { columnGap = 0, controlH = null }: { columnGap?: number; controlH?: number | null }
): TElement => {
  STYLES.set(element, {
    columnGap: `${String(columnGap)}px`,
    ['getPropertyValue']: (property) =>
      property === '--control-h-sm' && controlH !== null ? `${String(controlH)}px` : ''
  })
  return element
}

const boxOf = (width: number): DOMRect => ({
  x: 0,
  y: 0,
  width,
  height: 0,
  top: 0,
  left: 0,
  right: width,
  bottom: 0,
  toJSON: (): object => ({})
})

const boxedDiv = (width: number): HTMLElement => {
  const element = document.createElement('div')
  element.getBoundingClientRect = (): DOMRect => boxOf(width)
  return element
}

const GAP = 6
const CONTROL_H = 30
const ICON_UNIT = CONTROL_H + GAP // 36 — what any unlabelled action costs

interface Bar {
  host: Ref<HTMLElement | null>
  group: Ref<HTMLElement | null>
  row: HTMLElement
  actions: HTMLElement
}

const shownWidth = (actions: HTMLElement): number =>
  [...actions.querySelectorAll('[data-action]')].reduce(
    (sum, control) => sum + control.getBoundingClientRect().width,
    0
  )

function bar({
  available,
  other = 0,
  actions
}: {
  available: number
  other?: number
  actions: Record<string, number>
}): Bar {
  const group = withStyle(boxedDiv(0), { columnGap: GAP, controlH: CONTROL_H })
  for (const [id, width] of Object.entries(actions)) {
    const child = boxedDiv(width)
    child.dataset['action'] = id
    group.append(child)
  }
  // The group measures the sum of whatever is still shown.
  group.getBoundingClientRect = (): DOMRect => boxOf(shownWidth(group))

  // columnGap 0 so `other` is exactly the whole non-action cost of the row.
  const host = withStyle(boxedDiv(0), { columnGap: 0 })
  Object.defineProperty(host, 'clientWidth', { get: () => available })
  Object.defineProperty(host, 'scrollWidth', { get: () => other + shownWidth(group) })
  // A real sibling, not a subtraction: scrollWidth never reports less than
  // clientWidth and so cannot be used to back it out.
  if (other) host.append(boxedDiv(other))
  host.append(group)
  document.body.append(host)

  return { host: ref(host), group: ref(group), row: host, actions: group }
}

// v-if removes a folded control; the DOM the next measurement sees has it gone.
const applyFold = (refs: Bar, folded: string[]): void => {
  for (const id of folded) refs.actions.querySelector(`[data-action="${id}"]`)?.remove()
}

const ROWS: BarRow[] = [
  { id: 'toggle-paste', isPinned: false },
  { id: 'save', isPinned: true, isLabelled: true },
  { id: 'share-current', isPinned: true },
  { id: 'copy-diff', isPinned: false },
  { id: 'export-image', isPinned: false },
  { id: 'clear', isPinned: false }
]
const ORDER = ['clear', 'export-image', 'copy-diff', 'toggle-paste']
// Drawn widths. Only Save's is read (60 + the 6px gap); every other action costs
// one icon unit whatever it measures, so the row costs 66 + 5 × 36 = 246.
const WIDTHS = {
  'toggle-paste': 30,
  save: 60,
  'share-current': 30,
  'copy-diff': 30,
  'export-image': 30,
  clear: 30
}
const ROW_TOTAL = 66 + 5 * ICON_UNIT

const mounted = { unmount: (): void => undefined }
afterEach(() => {
  mounted.unmount()
  mounted.unmount = (): void => undefined
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

const start = (refs: Bar, signature: Ref<string> = ref('a')): ToolbarOverflow => {
  const view = mountFor(() =>
    useToolbarOverflow(refs, { rows: () => ROWS, order: () => ORDER, signature })
  )
  mounted.unmount = view.unmount
  return view.answer
}

describe('useToolbarOverflow', () => {
  it('folds nothing while the icons and the labelled primary fit', async () => {
    const overflow = start(bar({ available: ROW_TOTAL, actions: WIDTHS }))
    await nextTick()
    expect(overflow.folded.value).toEqual([])
  })

  it('charges an icon one unit whatever it measures, and the primary its width', async () => {
    // Labelled widths would cost 216; icons and Save cost 246, so 230 folds.
    const overflow = start(bar({ available: 230, actions: { ...WIDTHS, 'toggle-paste': 90 } }))
    await nextTick()
    // One fold leaves 210, plus the 36 trigger = 246 > 230; two leave 174 + 36.
    expect(overflow.folded.value).toEqual(['clear', 'export-image'])
  })

  it('charges the row for what is NOT an action', async () => {
    const roomy = start(bar({ available: ROW_TOTAL + 100, other: 100, actions: WIDTHS }))
    await nextTick()
    expect(roomy.folded.value).toEqual([])
    mounted.unmount()
    const overflow = start(bar({ available: ROW_TOTAL + 99, other: 100, actions: WIDTHS }))
    await nextTick()
    expect(overflow.folded.value).toEqual(['clear', 'export-image'])
  })

  it('never folds a pinned action, whatever the width', async () => {
    const overflow = start(bar({ available: 10, actions: WIDTHS }))
    await nextTick()
    expect(overflow.folded.value).toEqual(ORDER)
  })

  it('does not cascade when it measures again after folding', async () => {
    const refs = bar({ available: 230, actions: WIDTHS })
    const overflow = start(refs)
    await nextTick()
    const first = [...overflow.folded.value]
    applyFold(refs, first)
    overflow.measure()
    expect(overflow.folded.value).toEqual(first)
  })

  // The tabs scroll, so they give ground before an action folds into the menu.
  it('counts what the tab strip beside it can still give back', async () => {
    const refs = bar({ available: 200, actions: WIDTHS })
    const topbar = document.createElement('div')
    topbar.className = 'topbar'
    const tabs = boxedDiv(300)
    tabs.className = 'diff-tabs'
    STYLES.set(tabs, { minWidth: '90px', columnGap: '0px', ['getPropertyValue']: () => '' })
    topbar.append(tabs, refs.row)
    document.body.append(topbar)

    const overflow = start(refs)
    await nextTick()
    // 246 into 200 folds on its own; the strip's 210 above its floor covers it.
    expect(overflow.folded.value).toEqual([])
  })

  it('re-measures the primary on a signature change, at an unchanged row width', async () => {
    const signature = ref('en')
    const refs = bar({ available: ROW_TOTAL, actions: WIDTHS })
    const overflow = start(refs, signature)
    await nextTick()
    expect(overflow.folded.value).toEqual([])

    // en-XA's "Save" is longer; the ROW does not change size, only its word.
    const save = refs.actions.querySelector('[data-action="save"]')
    if (save) save.getBoundingClientRect = (): DOMRect => boxOf(90)
    signature.value = 'en-XA'
    await nextTick()
    await nextTick()
    expect(overflow.folded.value).toEqual(['clear', 'export-image'])
  })

  it('observes the row AND its non-action siblings, and disconnects on unmount', async () => {
    const observed: Element[] = []
    const disconnected = { count: 0 }
    vi.stubGlobal('ResizeObserver', function observerOf(): object {
      return {
        observe: (element: Element): void => void observed.push(element),
        disconnect: (): void => {
          disconnected.count += 1
        }
      }
    })
    const refs = bar({ available: 400, other: 120, actions: WIDTHS })
    start(refs)
    // onMounted awaits remeasure() before it attaches, so the observer lands
    // a microtask after the first paint.
    await nextTick()
    await nextTick()

    expect(observed).toContain(refs.row)
    expect(observed).toContain(refs.row.children[0])
    // NOT the action group: folding changes its width, and watching that loops.
    expect(observed).not.toContain(refs.actions)

    mounted.unmount()
    mounted.unmount = (): void => undefined
    expect(disconnected.count).toBe(1)
  })

  it('observes the tab strip beside the bar, too', async () => {
    const observed: Element[] = []
    vi.stubGlobal('ResizeObserver', function observerOf(): object {
      return {
        observe: (element: Element): void => void observed.push(element),
        disconnect: (): void => undefined
      }
    })
    const refs = bar({ available: 400, actions: WIDTHS })
    const topbar = document.createElement('div')
    topbar.className = 'topbar'
    const tabs = boxedDiv(300)
    tabs.className = 'diff-tabs'
    topbar.append(tabs, refs.row)
    document.body.append(topbar)
    start(refs)
    await nextTick()
    await nextTick()
    expect(observed).toContain(tabs)
  })

  it('still fits the row where there is no ResizeObserver at all', async () => {
    expect(Reflect.has(globalThis, 'ResizeObserver')).toBe(false)
    const refs = bar({ available: 180, actions: WIDTHS })
    const overflow = start(refs)
    await nextTick()
    expect(overflow.folded.value).toEqual(['clear', 'export-image', 'copy-diff'])
  })

  it('folds nothing while the row is not there to measure', async () => {
    const overflow = start({
      host: ref(null),
      group: ref(null),
      row: boxedDiv(0),
      actions: boxedDiv(0)
    })
    await nextTick()
    overflow.measure()
    expect(overflow.folded.value).toEqual([])
  })
})
