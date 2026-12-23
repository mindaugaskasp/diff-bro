import { describe, expect, it } from 'vitest'
import { tabKeyTarget } from '../../../../../src/Modules/Tabs/Domain/Strip/tabKeyTarget'

const TABS = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
const from = (key: string, isColumn: boolean, id = 'b'): string | null =>
  tabKeyTarget(TABS, { id, key, isColumn })

describe('tabKeyTarget', () => {
  it('steps along a strip with Left and Right', () => {
    expect([from('ArrowLeft', false), from('ArrowRight', false)]).toEqual(['a', 'c'])
  })

  it('steps along a column with Up and Down', () => {
    expect([from('ArrowUp', true), from('ArrowDown', true)]).toEqual(['a', 'c'])
  })

  it('leaves the other pair of arrows to the page', () => {
    expect([from('ArrowUp', false), from('ArrowLeft', true)]).toEqual([null, null])
  })

  it('goes to either end on Home and End, in both layouts', () => {
    expect([from('Home', false), from('End', true)]).toEqual(['a', 'c'])
  })

  it('goes nowhere past an end, on another key, or with no tabs', () => {
    expect([from('ArrowRight', false, 'c'), from('Enter', false)]).toEqual([null, null])
    expect(tabKeyTarget([], { id: 'a', key: 'Home', isColumn: true })).toBeNull()
  })
})
