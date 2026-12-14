import { describe, expect, it } from 'vitest'
import SheetTabBar from '../../../../../src/Modules/Spreadsheet/Renderer/Components/SheetTabBar.vue'
import { diffWorkbooks } from '../../../../../src/Modules/Spreadsheet/Renderer/diffWorkbooks'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'

const SHEETS = diffWorkbooks(
  [
    { name: 'Edited', rows: [[1], [2]] },
    { name: 'Kept', rows: [[1]] },
    { name: 'Secret', rows: [[1]], hidden: true },
    { name: '', rows: [] },
    { name: 'Old', rows: [] }
  ],
  [
    { name: 'Edited', rows: [[1], [3]] },
    { name: 'Kept', rows: [[1]] },
    { name: 'Secret', rows: [[1]] },
    { name: '', rows: [] },
    { name: 'New', rows: [], hidden: true }
  ]
)

interface Tab {
  readonly name: string
  readonly badge: string
  readonly tip: string
  readonly isHiddenMarked: boolean
}

const tabsOf = (root: HTMLElement): Tab[] =>
  [...root.querySelectorAll<HTMLElement>('[role="tab"]')].map((tab) => ({
    name: tab.querySelector('.name')?.textContent ?? '',
    badge: tab.querySelector('.badge')?.textContent ?? '',
    tip: tab.dataset['tip'] ?? '',
    isHiddenMarked: tab.querySelector('.hidden-mark') !== null
  }))

describe('SheetTabBar', () => {
  it('names each sheet, counts its changes, and says which file alone holds one', () => {
    const { root } = mountComponent(SheetTabBar, { sheets: SHEETS, active: 0 })
    expect(tabsOf(root)).toEqual([
      { name: 'Edited', badge: '2', tip: '2 changes', isHiddenMarked: false },
      { name: 'Kept', badge: '', tip: '0 changes', isHiddenMarked: false },
      { name: 'Secret', badge: '', tip: 'Hidden sheet — 0 changes', isHiddenMarked: true },
      { name: '(unnamed)', badge: '', tip: '0 changes', isHiddenMarked: false },
      { name: 'Old', badge: 'only left', tip: 'only in the left file', isHiddenMarked: false },
      {
        name: 'New',
        badge: 'only right',
        tip: 'Hidden sheet — only in the right file',
        isHiddenMarked: true
      }
    ])
  })

  it('marks the active tab and the ones a side lacks', () => {
    const { root } = mountComponent(SheetTabBar, { sheets: SHEETS, active: 1 })
    const tabs = [...root.querySelectorAll('[role="tab"]')]
    expect(tabs.map((tab) => tab.getAttribute('aria-selected'))).toEqual([
      'false',
      'true',
      'false',
      'false',
      'false',
      'false'
    ])
    expect(tabs.map((tab) => tab.classList.contains('missing'))).toEqual([
      false,
      false,
      false,
      false,
      true,
      true
    ])
  })

  it('asks for the sheet a tab is clicked on', () => {
    const mounted = mountComponent(SheetTabBar, { sheets: SHEETS, active: 0 })
    const tabs = mounted.findAll('[role="tab"]')
    tabs[4]?.click()
    tabs[0]?.click()
    expect(mounted.emissions('select')).toEqual([[4], [0]])
  })
})
