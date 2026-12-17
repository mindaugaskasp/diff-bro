import { afterEach, describe, expect, it } from 'vitest'
import { type Studio, openStudio } from './pictureSubject'
import {
  type Band,
  type Scroller,
  currentScroller,
  elementScroller,
  registerScroller
} from './shotSubject'

afterEach(() => {
  registerScroller(null)
  document.body.replaceChildren()
})

const fileAt = (name: string): { path: string; name: string; content: string } => ({
  path: `/tmp/${name}`,
  name,
  content: `content of ${name}`
})

const PAIR = { mode: 'files', left: fileAt('a.txt'), right: fileAt('b.txt') }
const SHOWN = { previewUrl: 'data:image/png;base64,SHOT', width: 1800, height: 1280 }
const COLUMN = { x: 260, y: 88, width: 900, height: 640 }
const PANE = { top: 140, height: 588 }
// The strip above the scrolling pane: the column starts 52 pixels over it.
const HEADER = 52

// A studio with a saved comparison in it and the column on the page.
function studioWithSaved(payload: object = PAIR): { studio: Studio; id: string } {
  const studio = openStudio()
  studio.stageColumn()
  return { studio, id: studio.keepDiff('Nightly config', payload) }
}

// A viewer taller than its pane, registered as the one the camera scrolls.
function stageTall(studio: Studio, contentHeight: number, selection: Band | null = null): Scroller {
  studio.stageColumn(undefined, PANE)
  const held = { scrollTop: 0 }
  const scroller: Scroller = {
    contentHeight: () => contentHeight,
    viewportHeight: () => 588,
    scrollTop: () => held.scrollTop,
    scrollTo: (top): void => {
      held.scrollTop = top
    },
    selection: () => selection,
    viewportElement: () => null
  }
  registerScroller(scroller)
  return scroller
}

function showFiles(studio: Studio, left = 'a.txt', right = 'b.txt'): void {
  studio.comparison.receive('left', fileAt(left))
  studio.comparison.receive('right', fileAt(right))
}

const namesOnScreen = (studio: Studio): (string | undefined)[] => [
  studio.comparison.left?.name,
  studio.comparison.right?.name
]

describe('a picture of a saved comparison', () => {
  it('opens it, takes the column in one shot, and shows the picture', async () => {
    const { studio, id } = studioWithSaved()
    const seen: unknown[] = []
    studio.camera.onShot = (): void => void seen.push(namesOnScreen(studio))
    await studio.exportSaved(id)
    expect(seen).toEqual([['a.txt', 'b.txt']])
    expect(studio.camera.captured).toEqual([COLUMN])
    expect(studio.picture()).toMatchObject({
      id,
      name: 'Nightly config',
      subject: 'diff',
      ...SHOWN
    })
    expect(studio.isCapturing()).toBe(false)
  })

  it('keeps the app out of its own picture for as long as the shutter is open', async () => {
    const { studio, id } = studioWithSaved()
    const seen: boolean[] = []
    studio.camera.onShot = (): void => void seen.push(studio.isCapturing())
    await studio.exportSaved(id)
    expect([seen, studio.isCapturing()]).toEqual([[true], false])
  })

  it('waits for the comparison to be drawn afresh, the still frame, and four frames more', async () => {
    const { studio, id } = studioWithSaved()
    const before = studio.comparison.diffRevision
    studio.onFrame = (frame): void => {
      if (frame === 20) studio.comparison.markDrawn()
    }
    const seen: number[] = []
    studio.camera.onShot = (): void =>
      void seen.push(studio.comparison.diffRevision, studio.frames())
    await studio.exportSaved(id)
    expect(seen).toEqual([before + 1, 26])
  })

  it('is taken of the saved one, and what was on screen is put back as it was', async () => {
    const { studio, id } = studioWithSaved({
      mode: 'files',
      left: fileAt('saved-l.txt'),
      right: fileAt('saved-r.txt')
    })
    showFiles(studio, 'live-l.txt', 'live-r.txt')
    const seen: unknown[] = []
    studio.camera.onShot = (): void => void seen.push(namesOnScreen(studio))
    await studio.exportSaved(id)
    expect(seen).toEqual([['saved-l.txt', 'saved-r.txt']])
    expect(namesOnScreen(studio)).toEqual(['live-l.txt', 'live-r.txt'])
    expect(studio.comparison.diffSaved).toBe(false)
  })

  it('puts pasted work back as it was, saved or not', async () => {
    const { studio, id } = studioWithSaved()
    Object.assign(studio.comparison, {
      mode: 'paste',
      pasteLeft: 'work in progress',
      pasteRight: 'other side',
      diffSaved: false
    })
    await studio.exportSaved(id)
    expect(studio.comparison).toMatchObject({
      mode: 'paste',
      pasteLeft: 'work in progress',
      pasteRight: 'other side',
      diffSaved: false
    })
    expect(studio.picture()).toMatchObject({ id, name: 'Nightly config' })
  })

  it('puts what was on screen back even where the shot fails', async () => {
    const { studio, id } = studioWithSaved()
    Object.assign(studio.comparison, { mode: 'paste', pasteLeft: 'work in progress' })
    studio.camera.capture = { refusal: 'bad-rect' }
    await studio.exportSaved(id)
    expect([studio.comparison.pasteLeft, studio.comparison.diffSaved]).toEqual([
      'work in progress',
      false
    ])
    expect(studio.picture()).toBeNull()
  })

  it('is nothing for an id that is no saved comparison', async () => {
    const { studio } = studioWithSaved()
    await studio.exportSaved('no-such-id')
    expect([studio.picture(), studio.camera.captured, studio.notice()]).toEqual([null, [], null])
  })

  it('says so where the saved comparison no longer opens, and takes nothing', async () => {
    const { studio, id } = studioWithSaved()
    studio.expireDiff(id)
    await studio.exportSaved(id)
    expect([studio.picture(), studio.camera.captured]).toEqual([null, []])
    expect(studio.notice()).toContain('expired or could not be decrypted')
  })

  it('says so where main refuses the shot, and shows no picture', async () => {
    const { studio, id } = studioWithSaved()
    studio.camera.capture = { refusal: 'bad-rect' }
    await studio.exportSaved(id)
    expect([studio.picture(), studio.isCapturing()]).toEqual([null, false])
    expect(studio.notice()).toContain('Could not take a picture')
  })

  it('says so where the channel itself fails, and lets the app back into view', async () => {
    const { studio, id } = studioWithSaved()
    studio.camera.capture = new Error('the channel broke')
    await studio.exportSaved(id)
    expect([studio.picture(), studio.isCapturing()]).toEqual([null, false])
    expect(studio.notice()).toContain('Could not take a picture')
  })

  it('asks nothing of main where there is no column on the page to take', async () => {
    const studio = openStudio()
    const id = studio.keepDiff('Nightly config', PAIR)
    await studio.exportSaved(id)
    expect([studio.picture(), studio.camera.captured]).toEqual([null, []])
    expect(studio.notice()).toContain('Could not take a picture')
  })
})

const coveredAt = async (scale: number): Promise<number> => {
  const studio = openStudio()
  stageTall(studio, 200_000)
  Reflect.set(window, 'devicePixelRatio', scale)
  studio.setMaxHeight(2940)
  await studio.exportSaved(studio.keepDiff('Nightly config', PAIR))
  return studio.camera.slices.reduce((sum, slice) => sum + slice.rect.height, 0)
}

describe('a picture of a view taller than its pane', () => {
  it('is taken a pane at a time and joined, never in one shot', async () => {
    const studio = openStudio()
    stageTall(studio, 1400)
    const id = studio.keepDiff('Nightly config', PAIR)
    await studio.exportSaved(id)
    expect(studio.camera.captured).toEqual([])
    expect(studio.camera.slices).toEqual([
      { rect: { x: 260, y: 88, width: 900, height: HEADER + 588 }, isFirst: true, scrolledTo: 0 },
      { rect: { x: 260, y: 140, width: 900, height: 588 }, isFirst: false, scrolledTo: 588 },
      { rect: { x: 260, y: 140 + 364, width: 900, height: 224 }, isFirst: false, scrolledTo: 812 }
    ])
    expect(studio.camera.stitches).toBe(1)
    expect(studio.picture()).toMatchObject({ id, ...SHOWN, isTruncated: false })
  })

  it('has the panes named on its first strip only', async () => {
    const studio = openStudio()
    stageTall(studio, 1400)
    const seen: boolean[] = []
    studio.camera.onShot = (): void => void seen.push(studio.isCapturingTail())
    await studio.exportSaved(studio.keepDiff('Nightly config', PAIR))
    expect([seen, studio.isCapturingTail()]).toEqual([[false, true, true], false])
  })

  it('leaves the reader where they were', async () => {
    const studio = openStudio()
    const scroller = stageTall(studio, 1400)
    scroller.scrollTo(300)
    await studio.exportSaved(studio.keepDiff('Nightly config', PAIR))
    expect(scroller.scrollTop()).toBe(300)
  })

  it('stops at the most the person lets a picture be tall, and says it was cut', async () => {
    const studio = openStudio()
    stageTall(studio, 200_000)
    studio.setMaxHeight(2940)
    await studio.exportSaved(studio.keepDiff('Nightly config', PAIR))
    const covered = studio.camera.slices.reduce((sum, slice) => sum + slice.rect.height, 0)
    expect(covered - HEADER).toBe(2940)
    expect(studio.picture()?.isTruncated).toBe(true)
  })

  it('covers as much of the view whatever the display’s scale', async () => {
    expect(await coveredAt(1)).toBe(await coveredAt(2))
  })

  it('gives up at a strip main refuses, and joins nothing', async () => {
    const studio = openStudio()
    const scroller = stageTall(studio, 1400)
    studio.camera.refusedSlice = 1
    await studio.exportSaved(studio.keepDiff('Nightly config', PAIR))
    expect([studio.camera.slices.length, studio.camera.stitches]).toEqual([2, 0])
    expect([studio.picture(), scroller.scrollTop(), studio.isCapturingTail()]).toEqual([
      null,
      0,
      false
    ])
    expect(studio.notice()).toContain('Could not take a picture')
  })

  it('says so where the join is refused', async () => {
    const studio = openStudio()
    stageTall(studio, 1400)
    studio.camera.stitch = { refusal: 'empty' }
    await studio.exportSaved(studio.keepDiff('Nightly config', PAIR))
    expect(studio.picture()).toBeNull()
    expect(studio.notice()).toContain('Could not take a picture')
  })

  it('waits for a streamed view to say it holds its rows, from the second strip on', async () => {
    const studio = openStudio()
    stageTall(studio, 1400)
    const big = { path: '/big/a.log', name: 'a.log', kind: 'streamed', size: 9 }
    studio.comparison.receive('left', big)
    studio.comparison.receive('right', { ...big, path: '/big/b.log', name: 'b.log' })
    const drawn: number[] = []
    studio.onFrame = (frame): void => {
      if (frame % 10 === 0) studio.comparison.markDrawn()
    }
    studio.camera.onShot = (): void => void drawn.push(studio.comparison.diffRevision)
    await studio.exportCurrent()
    expect(drawn).toHaveLength(3)
    expect(drawn[1]).toBeGreaterThan(drawn[0] ?? 0)
    expect(drawn[2]).toBeGreaterThan(drawn[1] ?? 0)
  })
})

describe('a picture of what is on screen', () => {
  it('is of the lines picked alone, where lines are picked', async () => {
    const studio = openStudio()
    stageTall(studio, 4000, { top: 1000, bottom: 1300 })
    showFiles(studio)
    await studio.exportCurrent()
    expect(studio.camera.captured).toEqual([])
    expect(studio.camera.slices).toEqual([
      { rect: { x: 260, y: 88, width: 900, height: HEADER + 300 }, isFirst: true, scrolledTo: 1000 }
    ])
    expect(studio.picture()).toMatchObject({ id: null, name: 'a.txt ↔ b.txt', subject: 'diff' })
  })

  it('reaches lines picked at the very end, where the scroll stops short of them', async () => {
    const studio = openStudio()
    const scroller = stageTall(studio, 4000, { top: 3800, bottom: 4000 })
    showFiles(studio)
    await studio.exportCurrent()
    expect(studio.camera.slices).toEqual([
      { rect: { x: 260, y: 140 + 388, width: 900, height: 200 }, isFirst: true, scrolledTo: 3412 }
    ])
    expect(scroller.scrollTop()).toBe(0)
  })

  it('is of the whole view in one shot, where no lines are picked and it fits', async () => {
    const studio = openStudio()
    stageTall(studio, 300)
    showFiles(studio)
    await studio.exportCurrent()
    expect([studio.camera.captured, studio.camera.slices]).toEqual([[COLUMN], []])
    expect(studio.picture()).toMatchObject({ id: null })
  })

  it('takes no time waiting for a comparison that is already drawn', async () => {
    const studio = openStudio()
    studio.stageColumn()
    showFiles(studio)
    const seen: number[] = []
    studio.camera.onShot = (): void => void seen.push(studio.frames())
    await studio.exportCurrent()
    expect(seen).toEqual([6])
  })

  it('is named after pasted sides by what they are called', async () => {
    const studio = openStudio()
    studio.stageColumn()
    Object.assign(studio.comparison, { mode: 'files', left: null, right: null })
    showFiles(studio, 'only.txt', 'other.txt')
    await studio.exportCurrent()
    expect(studio.picture()?.name).toBe('only.txt ↔ other.txt')
  })

  it('is refused where the lines picked cannot be reached by any viewer', async () => {
    const studio = openStudio()
    studio.stageColumn(undefined, PANE)
    registerScroller({
      contentHeight: () => 0,
      viewportHeight: () => 588,
      scrollTop: () => 0,
      scrollTo: (): void => undefined,
      selection: () => ({ top: 10, bottom: 20 }),
      viewportElement: () => null
    })
    showFiles(studio)
    await studio.exportCurrent()
    expect([studio.camera.captured, studio.camera.slices, studio.picture()]).toEqual([[], [], null])
    expect(studio.notice()).toContain('Could not take a picture')
  })

  it('is refused where pasted text is still being typed, or a side is missing', async () => {
    const studio = openStudio()
    studio.stageColumn()
    expect(studio.canExport()).toBe(false)
    studio.comparison.receive('left', fileAt('a.txt'))
    expect(studio.canExport()).toBe(false)
    studio.comparison.receive('right', fileAt('b.txt'))
    expect(studio.canExport()).toBe(true)
    Object.assign(studio.comparison, { mode: 'paste' })
    expect(studio.canExport()).toBe(false)
    await studio.exportCurrent()
    expect([studio.camera.captured, studio.picture()]).toEqual([[], null])
    expect(studio.notice()).toContain('Nothing to export')
  })
})

interface GridBox {
  scrollHeight: number
  clientHeight: number
  scrollWidth: number
  clientWidth: number
}

const sheet = (name: string): { path: string; name: string; kind: string; sheets: object[] } => ({
  path: `/tmp/${name}`,
  name,
  kind: 'spreadsheet',
  sheets: [{ name: 'S1', rows: [['a', 1]] }]
})

// The grids of a workbook comparison in the column, as the one viewer the
// camera scrolls.
function stageGrid(studio: Studio, size: GridBox): void {
  const column = studio.stageColumn({ left: 260, top: 88, width: 900, height: 700 })
  const grids = document.createElement('div')
  Object.assign(grids, { ['getBoundingClientRect']: (): object => ({ top: 140, height: 600 }) })
  for (const [name, held] of Object.entries(size)) {
    Object.defineProperty(grids, name, { ['value']: Number(held) })
  }
  column.append(grids)
  registerScroller(elementScroller(() => grids))
  studio.comparison.receive('left', sheet('a.xlsx'))
  studio.comparison.receive('right', sheet('b.xlsx'))
}

describe('a picture of a grid', () => {
  it('is offered, and taken a pane at a time like any tall view', async () => {
    const studio = openStudio()
    stageGrid(studio, { scrollHeight: 1800, clientHeight: 600, scrollWidth: 900, clientWidth: 900 })
    expect(studio.canExport()).toBe(true)
    await studio.exportCurrent()
    expect(studio.camera.slices.map((slice) => slice.scrolledTo)).toEqual([0, 600, 1200])
    expect(studio.picture()).toMatchObject({ ...SHOWN, hiddenColumns: 0 })
    expect(currentScroller()?.scrollTop()).toBe(0)
  })

  it('says how many screens of columns it could not reach', async () => {
    const studio = openStudio()
    stageGrid(studio, { scrollHeight: 600, clientHeight: 600, scrollWidth: 2700, clientWidth: 900 })
    await studio.exportCurrent()
    expect(studio.camera.captured).toHaveLength(1)
    expect(studio.picture()?.hiddenColumns).toBe(2)
  })

  it('counts no columns where no viewer is there to ask', async () => {
    const studio = openStudio()
    studio.stageColumn()
    showFiles(studio)
    await studio.exportCurrent()
    expect(studio.picture()?.hiddenColumns).toBe(0)
  })
})

const DEPLOY = { name: 'Deploy steps', content: '{ "a": 1 }', language: 'json' }

// Marks the stage painted, or failed, on a frame.
function paintOn(studio: Studio, frame: number, isFailure = false): void {
  Object.assign(studio, {
    onFrame: (painted: number): void => {
      if (painted !== frame) return
      if (isFailure) studio.markStageFailed()
      else studio.markStagePainted()
    }
  })
}

describe('a picture of a snippet', () => {
  it('puts it on a stage, takes it once the stage is painted, and takes the stage down', async () => {
    const studio = openStudio()
    studio.stageColumn()
    const id = studio.addSnippet(DEPLOY)
    paintOn(studio, 30)
    const seen: unknown[] = []
    studio.camera.onShot = (): void => void seen.push(studio.snippetStage(), studio.frames())
    await studio.exportSnippet(id)
    expect(seen).toEqual([
      {
        name: 'Deploy steps',
        language: 'json',
        code: '{ "a": 1 }',
        isReady: true,
        hasFailed: false
      },
      36
    ])
    expect(studio.picture()).toMatchObject({
      id,
      name: 'Deploy steps',
      subject: 'snippet',
      ...SHOWN
    })
    expect([studio.snippetStage(), studio.isCapturing()]).toEqual([null, false])
  })

  it('is called a diagram where a diagram is what was drawn', async () => {
    const studio = openStudio()
    studio.stageColumn()
    paintOn(studio, 2)
    const flow = { name: 'Flow', content: 'flowchart TD\n A-->B', language: 'mermaid' }
    await studio.exportSnippet(studio.addSnippet(flow))
    expect(studio.picture()).toMatchObject({ name: 'Flow', subject: 'diagram' })
  })

  it('is not taken of a diagram that would not draw', async () => {
    const studio = openStudio()
    studio.stageColumn()
    paintOn(studio, 2, true)
    const broken = { name: 'Broken', content: 'flowchart ???', language: 'mermaid' }
    await studio.exportSnippet(studio.addSnippet(broken))
    expect([studio.camera.captured, studio.picture(), studio.snippetStage()]).toEqual([
      [],
      null,
      null
    ])
    expect(studio.notice()).toContain('could not be rendered')
  })

  it('is refused of a hidden snippet, whose text is never read', async () => {
    const studio = openStudio()
    studio.stageColumn()
    const id = studio.addSnippet({
      name: 'API key',
      content: 'sk-live',
      language: 'plaintext',
      isSecret: true
    })
    await studio.exportSnippet(id)
    expect([studio.snippetReads(), studio.camera.captured, studio.picture()]).toEqual([0, [], null])
    expect(studio.snippetStage()).toBeNull()
    expect(studio.notice()).toContain('Hidden')
  })

  it('is nothing for an id that is no snippet, and says so where its text cannot be read', async () => {
    const studio = openStudio()
    studio.stageColumn()
    await studio.exportSnippet('no-such-id')
    expect([studio.picture(), studio.notice()]).toEqual([null, null])
    await studio.exportSnippet(studio.addSnippet({ ...DEPLOY, content: null }))
    expect([studio.snippetStage(), studio.camera.captured]).toEqual([null, []])
    expect(studio.notice()).toContain('could not be')
  })

  it('takes the stage down, and lets the app back into view, where the shot fails', async () => {
    const studio = openStudio()
    studio.stageColumn()
    paintOn(studio, 2)
    studio.camera.capture = new Error('the channel broke')
    await studio.exportSnippet(studio.addSnippet(DEPLOY))
    expect([studio.snippetStage(), studio.isCapturing(), studio.picture()]).toEqual([
      null,
      false,
      null
    ])
    expect(studio.notice()).toContain('Could not take a picture')
  })

  it('marks nothing where no stage is up', () => {
    const studio = openStudio()
    studio.markStagePainted()
    studio.markStageFailed()
    expect(studio.snippetStage()).toBeNull()
  })
})

describe('the picture a window is shown', () => {
  it('is copied by main, which holds it, and the person is told', async () => {
    const studio = openStudio()
    await studio.copy()
    expect([studio.camera.copies, studio.isCopied()]).toEqual([1, true])
    expect(studio.notice()).toContain('copied to clipboard')
  })

  it('is said not to be copied where main refuses', async () => {
    const studio = openStudio()
    studio.camera.copyRefusal = 'nothing-captured'
    await studio.copy()
    expect(studio.isCopied()).toBe(false)
    expect(studio.notice()).toContain('Could not copy')
  })

  it('is saved under its own name, and the person is told where', async () => {
    const { studio, id } = studioWithSaved()
    await studio.exportSaved(id)
    studio.camera.save = { path: '/tmp/Nightly config.png' }
    await studio.save()
    expect(studio.camera.savedAs).toEqual(['Nightly config'])
    expect(studio.notice()).toContain('/tmp/Nightly config.png')
  })

  it('is saved as diff where there is no picture to name it', async () => {
    const studio = openStudio()
    await studio.save()
    expect(studio.camera.savedAs).toEqual(['diff'])
  })

  it('says nothing where the person closes the dialog, and says so where the save fails', async () => {
    const studio = openStudio()
    studio.camera.save = 'cancelled'
    await studio.save()
    expect(studio.notice()).toBeNull()
    studio.camera.save = { refusal: 'nothing-captured' }
    await studio.save()
    expect(studio.notice()).toContain('Could not save')
  })

  it('is let go of, here and in main, when its preview closes', async () => {
    const { studio, id } = studioWithSaved()
    await studio.exportSaved(id)
    studio.close()
    expect([studio.picture(), studio.camera.forgets]).toEqual([null, 1])
  })
})
