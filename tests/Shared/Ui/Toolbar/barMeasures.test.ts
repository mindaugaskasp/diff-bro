import { describe, expect, it } from 'vitest'
import { iconUnit, labelledWidths } from '../../../../src/Shared/Ui/Toolbar/barMeasures'

describe('a labelled action not drawn, or drawn at no width', () => {
  it('has no measurement', () => {
    const group = document.createElement('div')
    const drawn = document.createElement('button')
    drawn.dataset['action'] = 'save'
    group.append(drawn)
    expect(labelledWidths(group, ['save', 'gone'])).toEqual({})
  })
})

describe('a bar with no size scale', () => {
  it('costs an icon nothing but its gap', () => {
    expect(iconUnit(document.createElement('div'))).toBe(0)
  })
})
