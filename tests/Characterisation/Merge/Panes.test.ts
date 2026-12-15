import { afterEach, describe, expect, it, vi } from 'vitest'
import { type Panes, type Window, boundKeys, openSizes, openWindow } from './viewSubject'

afterEach(() => vi.restoreAllMocks())

const RAW =
  'head\n<<<<<<< HEAD\nreplicas: 5\n=======\nreplicas: 9\n>>>>>>> feature\nmid\n' +
  '<<<<<<< HEAD\n=======\nadded by theirs\n>>>>>>> feature\ntail\n'
const OURS = 'head\nreplicas: 5\nmid\ntail\n'
const THEIRS = 'head\nreplicas: 9\nmid\nadded by theirs\ntail\n'

function scene(
  content = RAW,
  sides: object = { ours: OURS, theirs: THEIRS }
): Window & { panes: Panes } {
  const window = openWindow()
  window.merge.begin({ content, ...sides })
  return { ...window, panes: window.openPanes() }
}

const resolvedFlags = ({ merge }: Window): boolean[] =>
  merge.state().regions.map((region) => region.isResolved)

describe('the three panes, as they open', () => {
  it('shows our side, the result and their side, with only the result writable', () => {
    const { panes } = scene()
    expect(panes.view().texts).toEqual({ ours: OURS, merged: OURS, theirs: THEIRS })
    const { ours, merged, theirs } = panes.editors
    expect([ours.isReadOnly, merged.isReadOnly, theirs.isReadOnly]).toEqual([true, false, true])
  })

  it('marks each region where our side stands, the first as the one being worked on', () => {
    expect(scene().panes.view().regions).toEqual([
      { line: 2, count: 1, mark: 'current' },
      { line: 4, count: 0, mark: 'open' }
    ])
  })

  it('bands each region in the side that holds it, and tints the columns that differ', () => {
    const { bands, tints } = scene().panes.view()
    expect(bands).toEqual({
      ours: [{ line: 2, count: 1 }],
      theirs: [
        { line: 2, count: 1 },
        { line: 4, count: 1 }
      ]
    })
    expect(tints).toEqual({
      ours: [{ line: 2, from: 11, to: 12 }],
      theirs: [{ line: 2, from: 11, to: 12 }]
    })
  })

  it('puts a take button beside each region a side holds', () => {
    expect(scene().panes.view().takes).toEqual({
      ours: [{ index: 0, top: 20, isDim: false }],
      theirs: [
        { index: 0, top: 20, isDim: false },
        { index: 1, top: 60, isDim: true }
      ]
    })
  })
})

const band = (className: string, edge: string): object => ({
  className,
  edge,
  isWholeLine: true,
  hasRulerMark: true
})
const tint = (className: string): object => ({
  className,
  isWholeLine: false,
  hasRulerMark: false
})

describe('how the panes draw what they mark', () => {
  it('gives each side its own band, edge strip and tint, and marks every band in the scrollbar', () => {
    const { drawn } = scene().panes.view()
    expect(drawn.ours).toEqual([
      band('merge-side-ours', 'merge-edge-ours'),
      tint('merge-word merge-word-ours')
    ])
    expect(drawn.theirs).toEqual([
      band('merge-side-theirs', 'merge-edge-theirs'),
      tint('merge-word merge-word-theirs'),
      band('merge-side-theirs', 'merge-edge-theirs')
    ])
  })

  it('draws a region by its state: being worked on, still to decide, or settled', () => {
    const stage = scene()
    expect(stage.panes.view().drawn.merged).toEqual([
      band('merge-region current', 'merge-region-edge'),
      band('merge-region', 'merge-region-edge')
    ])
    stage.panes.take(0, 'theirs')
    expect(stage.panes.view().drawn.merged).toEqual([
      band('merge-region resolved', 'merge-region-done'),
      band('merge-region', 'merge-region-edge')
    ])
  })

  it('keeps a settled region drawn as settled when the reader steps onto it', async () => {
    const stage = scene()
    stage.panes.take(1, 'theirs')
    stage.merge.step(1)
    await stage.panes.untilSettled()
    expect(stage.panes.view().drawn.merged).toEqual([
      band('merge-region', 'merge-region-edge'),
      band('merge-region resolved', 'merge-region-done')
    ])
  })

  it('makes every editor plain: no minimap, no menu, and no suggestions to swallow Enter', () => {
    expect(scene().panes.editorOptions).toEqual({
      editContext: false,
      automaticLayout: true,
      minimap: { enabled: false },
      overviewRulerBorder: false,
      hideCursorInOverviewRuler: true,
      scrollbar: { useShadows: false },
      scrollBeyondLastLine: false,
      contextmenu: false,
      fontSize: 12.5,
      quickSuggestions: false,
      suggestOnTriggerCharacters: false,
      wordBasedSuggestions: 'off',
      acceptSuggestionOnEnter: 'off',
      parameterHints: { enabled: false }
    })
  })
})

describe('the panes, when the merge changes under them', () => {
  it("show another file's three texts when a second merge begins", async () => {
    const stage = scene()
    stage.merge.begin({ content: 'a\n<<<<<<< HEAD\nx\n=======\ny\n>>>>>>> f\nb\n' })
    await stage.panes.untilSettled()
    expect(stage.panes.view().texts).toEqual({
      ours: 'a\nx\nb\n',
      merged: 'a\nx\nb\n',
      theirs: 'a\ny\nb\n'
    })
  })

  it('leaves the result as typed: the store follows the editor, and the editor is not rewritten', () => {
    const stage = scene()
    stage.panes.editors.merged.typeOver(1, 'typed')
    expect(stage.panes.view().texts.merged).toBe('typed\nreplicas: 5\nmid\ntail\n')
    expect(stage.merge.state().merged).toBe('typed\nreplicas: 5\nmid\ntail\n')
  })
})

describe('answering a region', () => {
  it('writes their lines over ours, and marks the region done', () => {
    const stage = scene()
    stage.panes.take(0, 'theirs')
    expect(stage.merge.state().merged).toBe('head\nreplicas: 9\nmid\ntail\n')
    expect(resolvedFlags(stage)).toEqual([true, false])
    expect(stage.panes.view().regions).toEqual([
      { line: 2, count: 1, mark: 'done' },
      { line: 4, count: 0, mark: 'open' }
    ])
  })

  it('inserts into a region our side deleted, without touching the line that sits there', () => {
    const stage = scene()
    stage.panes.take(1, 'theirs')
    expect(stage.merge.state().merged).toBe('head\nreplicas: 5\nmid\nadded by theirs\ntail\n')
    expect(stage.panes.view().regions[1]).toEqual({ line: 4, count: 1, mark: 'done' })
  })

  it('answers the same region again from where it now sits', () => {
    const stage = scene()
    stage.panes.take(1, 'theirs')
    stage.panes.take(1, 'neither')
    expect(stage.merge.state().merged).toBe(OURS)
    expect(stage.panes.view().regions[1]).toMatchObject({ line: 4, count: 0 })
    stage.panes.take(1, 'both')
    expect(stage.merge.state().merged).toBe('head\nreplicas: 5\nmid\nadded by theirs\ntail\n')
  })

  it("keeps both in the file's own order, and moves the regions below it", () => {
    const stage = scene()
    stage.panes.take(0, 'both')
    expect(stage.merge.state().merged).toBe('head\nreplicas: 5\nreplicas: 9\nmid\ntail\n')
    expect(stage.panes.view().regions).toEqual([
      { line: 2, count: 2, mark: 'done' },
      { line: 5, count: 0, mark: 'open' }
    ])
    stage.panes.take(1, 'theirs')
    expect(stage.merge.state().merged).toBe(
      'head\nreplicas: 5\nreplicas: 9\nmid\nadded by theirs\ntail\n'
    )
  })

  it('takes neither, and can still put a side back there', () => {
    const stage = scene()
    stage.panes.take(0, 'neither')
    expect(stage.merge.state().merged).toBe('head\nmid\ntail\n')
    expect(stage.panes.view().regions).toEqual([
      { line: 2, count: 0, mark: 'done' },
      { line: 3, count: 0, mark: 'open' }
    ])
    stage.panes.take(1, 'theirs')
    stage.panes.take(0, 'ours')
    expect(stage.merge.state().merged).toBe('head\nreplicas: 5\nmid\nadded by theirs\ntail\n')
  })

  it('answers every region one way, after which the file can be saved', () => {
    const stage = scene()
    stage.panes.takeAll('theirs')
    expect(stage.merge.state()).toMatchObject({ merged: THEIRS, remaining: 0, canSave: true })
  })

  it.each([
    [0, 'mine'],
    [0, ''],
    [9, 'ours'],
    [-1, 'theirs']
  ])('changes nothing for the region %i and the answer %j', (index, choice) => {
    const stage = scene()
    stage.panes.take(index, choice)
    expect(stage.merge.state().merged).toBe(OURS)
    expect(resolvedFlags(stage)).toEqual([false, false])
  })

  it('writes the last region of a file whose closing marker has no newline', () => {
    const stage = scene('a\n<<<<<<< HEAD\nx\n=======\ny\n>>>>>>> f', {})
    expect(stage.merge.state().merged).toBe('a\nx\n')
    stage.panes.take(0, 'theirs')
    expect(stage.merge.state().merged).toBe('a\ny\n')
    stage.panes.take(0, 'neither')
    expect(stage.merge.state().merged).toBe('a\n')
  })

  it("writes the file's own line ending into a CRLF file", () => {
    const crlf =
      'head\r\n<<<<<<< HEAD\r\nours\r\n=======\r\ntheirs\r\nmore\r\n>>>>>>> f\r\ntail\r\n'
    const stage = scene(crlf, {})
    stage.panes.take(0, 'theirs')
    expect(stage.merge.state().merged).toBe('head\r\ntheirs\r\nmore\r\ntail\r\n')
  })
})

describe('typing in the result', () => {
  it('answers the region that was typed in, and no other', () => {
    const stage = scene()
    stage.panes.editors.merged.typeOver(2, 'replicas: 7')
    expect(stage.merge.state().merged).toBe('head\nreplicas: 7\nmid\ntail\n')
    expect(resolvedFlags(stage)).toEqual([true, false])
  })

  it('answers nothing for typing outside every region', () => {
    const stage = scene()
    stage.panes.editors.merged.typeOver(1, 'HEAD')
    expect(stage.merge.state().merged).toBe('HEAD\nreplicas: 5\nmid\ntail\n')
    expect(resolvedFlags(stage)).toEqual([false, false])
  })

  it('leaves a region answered by a button answered when it is typed in after', () => {
    const stage = scene()
    stage.panes.take(0, 'theirs')
    stage.panes.editors.merged.typeOver(2, 'replicas: 7')
    expect(resolvedFlags(stage)).toEqual([true, false])
    expect(stage.merge.state().merged).toBe('head\nreplicas: 7\nmid\ntail\n')
  })
})

describe('moving through the regions', () => {
  it('marks the region the reader stepped to, and lights its take buttons', async () => {
    const stage = scene()
    stage.merge.step(1)
    await stage.panes.untilSettled()
    const view = stage.panes.view()
    expect(view.regions.map((region) => region.mark)).toEqual(['open', 'current'])
    expect(view.takes.theirs.map((button) => button.isDim)).toEqual([true, false])
  })

  it('brings a region into view and puts the caret on it', () => {
    const stage = scene()
    stage.panes.reveal(1)
    const { merged } = stage.panes.editors
    expect(merged.revealedLines()).toEqual([4])
    stage.panes.reveal(9)
    expect(merged.revealedLines()).toEqual([4])
  })

  it('scrolls the three panes together, and moves the take buttons with them', () => {
    const stage = scene()
    stage.panes.editors.ours.scrollTo(40)
    const { merged, theirs } = stage.panes.editors
    expect([merged.scrollTop(), theirs.scrollTop()]).toEqual([40, 40])
    expect(stage.panes.view().takes).toEqual({
      ours: [],
      theirs: [{ index: 1, top: 20, isDim: true }]
    })
  })

  it('lets go of its editors when the view goes away', async () => {
    const stage = scene()
    await stage.panes.detach()
    const { ours, merged, theirs } = stage.panes.editors
    expect([ours.isDisposed(), merged.isDisposed(), theirs.isDisposed()]).toEqual([
      true,
      true,
      true
    ])
  })
})

const pressKey = (init: KeyboardEventInit, target: EventTarget = window): KeyboardEvent => {
  const event = new KeyboardEvent('keydown', { ...init, bubbles: true, cancelable: true })
  target.dispatchEvent(event)
  return event
}

describe('the key that steps, bound to the window', () => {
  it('steps on F7, back on Shift F7, and keeps the key from going further', () => {
    const steps: number[] = []
    const unbind = boundKeys((delta) => steps.push(delta))
    expect(pressKey({ key: 'F7' }).defaultPrevented).toBe(true)
    pressKey({ key: 'F7', shiftKey: true })
    expect(pressKey({ key: 'F8' }).defaultPrevented).toBe(false)
    expect(steps).toEqual([1, -1])
    unbind()
    pressKey({ key: 'F7' })
    expect(steps).toEqual([1, -1])
  })

  it('leaves the key to a dialog that is over the view', () => {
    const steps: number[] = []
    const unbind = boundKeys((delta) => steps.push(delta))
    const dialog = document.createElement('div')
    dialog.setAttribute('role', 'dialog')
    const field = dialog.appendChild(document.createElement('input'))
    document.body.append(dialog)
    expect(pressKey({ key: 'F7' }, field).defaultPrevented).toBe(false)
    expect(steps).toEqual([])
    dialog.remove()
    unbind()
  })
})

const dragTo = (clientX: number): void => {
  window.dispatchEvent(new MouseEvent('pointermove', { clientX }))
}
const letGo = (): void => {
  window.dispatchEvent(new MouseEvent('pointerup'))
}
const fractionsOf = (columns: string): number[] =>
  columns
    .split(' ')
    .filter((track) => track !== '0')
    .map((track) => Number.parseFloat(track))

describe("the panes' widths, dragged", () => {
  it('opens in thirds, or as it was left', () => {
    expect(openSizes().columns()).toBe('0.3333fr 0 0.3333fr 0 0.3333fr')
    expect(openSizes('{"ours":0.2,"merged":0.5}').columns()).toBe('0.2000fr 0 0.5000fr 0 0.3000fr')
  })

  it.each([['nope'], ['{"ours":"x","merged":0.5}'], ['null'], ['{}']])(
    'opens in thirds when what was kept reads %s',
    (kept) => {
      expect(openSizes(kept).columns()).toBe('0.3333fr 0 0.3333fr 0 0.3333fr')
    }
  )

  it('makes a kept split readable before it uses it', () => {
    expect(fractionsOf(openSizes('{"ours":0.95,"merged":0.9}').columns())).toEqual([
      0.76, 0.12, 0.12
    ])
  })

  it('moves the first grip between ours and the result, leaving theirs its width', () => {
    const sizes = openSizes()
    sizes.press('ours', 300, 900)
    expect(sizes.isResizing()).toBe(true)
    dragTo(390)
    const [ours, merged, theirs] = fractionsOf(sizes.columns())
    expect([ours, merged]).toEqual([0.4333, 0.2333])
    expect(theirs).toBeCloseTo(1 / 3, 3)
    expect(sizes.kept()).toBeNull()
    letGo()
    expect(sizes.isResizing()).toBe(false)
    expect(sizes.kept()?.ours).toBeCloseTo(0.4333, 3)
    expect(sizes.kept()?.merged).toBeCloseTo(0.2333, 3)
  })

  it('moves the second grip between the result and theirs, leaving ours its width', () => {
    const sizes = openSizes()
    sizes.press('merged', 600, 900)
    dragTo(690)
    expect(fractionsOf(sizes.columns())).toEqual([0.3333, 0.4333, 0.2333])
    letGo()
  })

  it('stops a pane from being dragged down to nothing', () => {
    const sizes = openSizes()
    sizes.press('ours', 300, 900)
    dragTo(-5000)
    expect(fractionsOf(sizes.columns())[0]).toBe(0.12)
    dragTo(5000)
    expect(fractionsOf(sizes.columns())[1]).toBe(0.12)
    letGo()
  })

  it('measures a drag against the window when the grip has no row', () => {
    const sizes = openSizes()
    const wide = window.innerWidth
    sizes.press('ours', 0, 0)
    dragTo(wide / 10)
    expect(fractionsOf(sizes.columns())[0]).toBeCloseTo(1 / 3 + 0.1, 3)
    letGo()
  })

  it('keeps the split of the second drag, measured from where the first left it', () => {
    const sizes = openSizes()
    sizes.press('ours', 300, 900)
    dragTo(210)
    letGo()
    sizes.press('merged', 500, 900)
    dragTo(590)
    letGo()
    expect(fractionsOf(sizes.columns())).toEqual([0.2333, 0.5333, 0.2333])
    expect(sizes.kept()?.ours).toBeCloseTo(0.2333, 3)
    expect(sizes.kept()?.merged).toBeCloseTo(0.5333, 3)
  })

  it('moves nothing once the grip is let go, and keeps nothing for a release with no drag', () => {
    const sizes = openSizes()
    letGo()
    expect(sizes.kept()).toBeNull()
    sizes.press('ours', 300, 900)
    letGo()
    const columns = sizes.columns()
    dragTo(700)
    expect(sizes.columns()).toBe(columns)
  })
})
