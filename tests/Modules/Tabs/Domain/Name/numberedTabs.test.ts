import { describe, expect, it } from 'vitest'
import { numberedTabs } from '../../../../../src/Modules/Tabs/Domain/Name/numberedTabs'
import type { DiffTab } from '../../../../../src/Modules/Tabs/Domain/Tab/DiffTab'

const tab = (id: string, title: string, customTitle?: string): DiffTab => ({
  id,
  title,
  snapshot: {},
  diffSaved: false,
  ...(customTitle === undefined ? {} : { customTitle })
})

describe('numberedTabs', () => {
  it('numbers the tabs that have no name, from the second on', () => {
    const named = numberedTabs([tab('a', ''), tab('b', 'left.json ↔ right.json'), tab('c', '')])
    expect(named.map((each) => each.label)).toEqual([
      'Untitled',
      'left.json ↔ right.json',
      'Untitled 2'
    ])
    expect(named.map((each) => each.shortLabel)).toEqual([
      'Untitled',
      'left ↔ right.json',
      'Untitled 2'
    ])
    expect(named.map((each) => each.tab.id)).toEqual(['a', 'b', 'c'])
  })

  it('leaves a name the reader typed as it is', () => {
    const [named] = numberedTabs([tab('a', '', 'Mine')])
    expect(named).toMatchObject({ label: 'Mine', shortLabel: 'Mine' })
  })
})
