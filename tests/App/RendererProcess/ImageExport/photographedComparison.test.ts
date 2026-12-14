import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import { photographedComparison } from '../../../../src/App/RendererProcess/ImageExport/photographedComparison'

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('photographedComparison.showSaved', () => {
  it('shows a blank comparison for what is no saved one, and puts a saved live one back saved', () => {
    const comparison = useDiffStore()
    Object.assign(comparison, { mode: 'paste', pasteLeft: 'live', diffSaved: true })
    const putBack = photographedComparison(comparison).showSaved('not a comparison')
    const shown = comparison.pasteLeft
    putBack()
    expect([shown, comparison.pasteLeft, comparison.diffSaved]).toEqual(['', 'live', true])
  })
})
