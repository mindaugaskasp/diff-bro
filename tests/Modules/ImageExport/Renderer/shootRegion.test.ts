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
