import { describe, expect, it } from 'vitest'
import TourRow from '../../../../../src/Modules/Onboarding/Renderer/Components/TourRow.vue'
import type { TourRow as Row } from '../../../../../src/Modules/Onboarding/Domain/Tour/tourRows'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'

const ROW: Row = {
  id: 'snippets',
  nameKey: 'onboarding.snippets.name',
  summaryKey: 'onboarding.snippets.summary',
  hue: 'snippet',
  icon: 'code',
  steps: 4,
  isDone: false,
  isNew: false
}

const rowOf = (row: Row, isDisabled?: boolean): ReturnType<typeof mountComponent<typeof TourRow>> =>
  mountComponent(TourRow, isDisabled === undefined ? { row } : { row, isDisabled })

describe('TourRow', () => {
  it('shows a tour not yet taken with its icon, name and summary, to start', () => {
    const mounted = rowOf(ROW)
    expect(mounted.find('.tour-row').dataset['tourRow']).toBe('snippets')
    expect(mounted.find('.glyph-well').dataset['hue']).toBe('snippet')
    expect(mounted.find('.tr-name').textContent).not.toBe('')
    expect(mounted.find('.tr-summary').textContent).toBe(
      'Keep text you reuse, with blanks to fill in'
    )
    expect(mounted.findAll('.new-badge, .tr-state')).toEqual([])
    expect(mounted.find('button').textContent.trim()).toBe('Start')
    expect(mounted.find('button').hasAttribute('disabled')).toBe(false)
  })

  it('marks a new tour new', () => {
    expect(rowOf({ ...ROW, isNew: true }).find('.new-badge').textContent).toBe('New')
  })

  it('marks a finished tour done, to replay', () => {
    const mounted = rowOf({ ...ROW, isDone: true })
    expect(mounted.find('.tr-state').textContent).toBe('Done')
    expect(mounted.find('button').textContent.trim()).toBe('Replay')
  })

  it('asks to take the tour', () => {
    const mounted = rowOf(ROW)
    mounted.find('button').click()
    expect(mounted.emissions('take')).toEqual([['snippets']])
  })

  it('cannot be taken while another tour runs', () => {
    expect(rowOf(ROW, true).find('button').hasAttribute('disabled')).toBe(true)
  })
})
