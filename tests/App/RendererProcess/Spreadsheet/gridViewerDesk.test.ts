import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import { gridViewerDesk } from '../../../../src/App/RendererProcess/Spreadsheet/gridViewerDesk'

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('gridViewerDesk', () => {
  it('reads the comparison two grids', () => {
    expect(gridViewerDesk.grids()).toEqual(useDiffStore().gridSheets())
  })

  it('takes the line counts off the comparison, which a grid does not have', () => {
    const comparison = useDiffStore()
    comparison.showStats({ additions: 2, deletions: 1 })
    gridViewerDesk.clearLineStats()
    expect(comparison.stats).toBeNull()
  })

  it('exports the change register through the comparison', async () => {
    const exported = vi.spyOn(useDiffStore(), 'exportChangeRegister').mockResolvedValue()
    await gridViewerDesk.exportRegister({ count: 1, text: 'a,b\n' })
    expect(exported).toHaveBeenCalledWith({ count: 1, text: 'a,b\n' })
  })

  it('hands the grid the step a command asked of the comparison', () => {
    expect(gridViewerDesk.stepRequest()).toBeNull()
    useDiffStore().stepChange(-1)
    expect(gridViewerDesk.stepRequest()).toEqual({ delta: -1 })
  })
})
