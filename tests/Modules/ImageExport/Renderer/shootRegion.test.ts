import { afterEach, describe, expect, it } from 'vitest'
import { openStudio } from '../../../Characterisation/ImageExport/pictureSubject'
import { registerScroller } from '../../../Characterisation/ImageExport/shotSubject'

afterEach(() => {
  registerScroller(null)
  document.body.replaceChildren()
})

const fileAt = (name: string): { path: string; name: string; content: string } => ({
  path: `/tmp/${name}`,
  name,
  content: name
})

// The legacy store cut the first strip from the top of the column
// whatever it held, so lines picked where the scroll stops short of them
// came out as the lines at the top of the pane.
describe('lines picked at the very end of a long view', () => {
  it('are cut from where they sit in the pane, and not from its top', async () => {
    const studio = openStudio()
    studio.stageColumn(undefined, { top: 140, height: 588 })
    const held = { scrollTop: 0 }
    registerScroller({
      contentHeight: () => 4000,
      viewportHeight: () => 588,
      scrollTop: () => held.scrollTop,
      scrollTo: (top): void => {
        held.scrollTop = top
      },
      selection: () => ({ top: 3800, bottom: 4000 }),
      viewportElement: () => null
    })
    studio.comparison.receive('left', fileAt('a.txt'))
    studio.comparison.receive('right', fileAt('b.txt'))
    await studio.exportCurrent()
    // Scrolled as far as it goes, 3412, the lines start 388 pixels down the
    // pane, which starts at 140.
    expect(studio.camera.slices).toEqual([
      { rect: { x: 260, y: 140 + 388, width: 900, height: 200 }, isFirst: true, scrolledTo: 3412 }
    ])
  })
})

const tallView = (start: number): void => {
  const held = { scrollTop: start }
  registerScroller({
    contentHeight: () => 2000,
    viewportHeight: () => 500,
    scrollTop: () => held.scrollTop,
    scrollTo: (top): void => {
      held.scrollTop = top
    },
    selection: () => null,
    viewportElement: () => null
  })
}

describe('a view taller than its pane', () => {
  it('is walked under a still frame, laid where the reader stood and lifted once they stand there again', async () => {
    const studio = openStudio()
    studio.stageColumn(undefined, { top: 140, height: 500 })
    tallView(700)
    studio.comparison.receive('left', fileAt('a.txt'))
    studio.comparison.receive('right', fileAt('b.txt'))
    await studio.exportCurrent()
    expect(studio.camera.slices.length).toBeGreaterThan(1)
    expect(studio.camera.still).toEqual([
      { held: 'freeze', scrolledTo: 700 },
      { held: 'thaw', scrolledTo: 700 }
    ])
  })

  it('is lifted from a walk main refuses part-way', async () => {
    const studio = openStudio()
    studio.stageColumn(undefined, { top: 140, height: 500 })
    tallView(0)
    studio.camera.refusedSlice = 1
    studio.comparison.receive('left', fileAt('a.txt'))
    studio.comparison.receive('right', fileAt('b.txt'))
    await studio.exportCurrent()
    expect(studio.camera.still.map((step) => step.held)).toEqual(['freeze', 'thaw'])
  })
})
