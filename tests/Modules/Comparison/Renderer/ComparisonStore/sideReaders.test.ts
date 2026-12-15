import { describe, expect, it } from 'vitest'
import { fileAt, openComparison } from '../../../../Characterisation/Comparison/storeSubject'

describe('whether the pasted inputs can be compared', () => {
  it('waits until each side holds text or a file', () => {
    const { typed: store } = openComparison()
    expect(store.canComparePasted()).toBe(false)
    store.pasteLeft = 'typed'
    expect(store.canComparePasted()).toBe(false)
    store.pasteRightFile = fileAt('b.txt')
    expect(store.canComparePasted()).toBe(true)
    store.pasteLeft = ''
    store.pasteLeftFile = fileAt('a.txt')
    expect(store.canComparePasted()).toBe(true)
  })

  it('counts whitespace as text, which the diff shows', () => {
    const { typed: store } = openComparison()
    Object.assign(store, { pasteLeft: ' \n', pasteRight: 'typed' })
    expect(store.canComparePasted()).toBe(true)
  })

  it('waits for the side left empty after Compare with text', () => {
    const { typed: store } = openComparison()
    store.receive('left', fileAt('a.txt'))
    store.compareWithText()
    expect(store.canComparePasted()).toBe(false)
    store.pasteRight = 'typed'
    expect(store.canComparePasted()).toBe(true)
  })
})
