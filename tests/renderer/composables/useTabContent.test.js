import { tabContents } from '../../../src/Modules/Tabs/renderer'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { startTabDrag } from '../../../src/renderer/src/composables/useTabContent'
import { TAB_DRAG_TYPE } from '../../../src/Modules/Snippets/renderer'

const live = (over = {}) => ({
  name: 'Notes',
  content: 'body',
  isSecret: false,
  snippetId: null,
  ...over
})

const dragEvent = () => {
  const data = {}
  return {
    preventDefault: vi.fn(),
    dataTransfer: { setData: (type, value) => (data[type] = value), data }
  }
}

describe('tab content', () => {
  afterEach(() => tabContents.unregister('t1'))

  it("a registered tab's current text becomes a comparison side", () => {
    tabContents.register('t1', () => live({ content: 'typed now' }))
    expect(tabContents.snippetSource('t1')).toEqual({
      path: null,
      name: 'Notes',
      content: 'typed now',
      snippetId: null
    })
  })

  it('is null for a tab that is gone or secret', () => {
    expect(tabContents.snippetSource('t1')).toBeNull()
    tabContents.register('t1', () => live({ isSecret: true }))
    expect(tabContents.snippetSource('t1')).toBeNull()
  })

  it('a drag carries the tab id, never the text', () => {
    tabContents.register('t1', () => live())
    const e = dragEvent()
    startTabDrag(e, 't1')
    expect(e.dataTransfer.data).toEqual({ [TAB_DRAG_TYPE]: 't1' })
  })

  it('a secret or unknown tab does not start a drag', () => {
    tabContents.register('t1', () => live({ isSecret: true }))
    const e = dragEvent()
    startTabDrag(e, 't1')
    expect(e.preventDefault).toHaveBeenCalled()
    const other = dragEvent()
    startTabDrag(other, 'nope')
    expect(other.preventDefault).toHaveBeenCalled()
  })
})
