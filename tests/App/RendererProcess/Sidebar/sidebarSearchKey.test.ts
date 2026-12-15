import { describe, expect, it } from 'vitest'
import { sidebarSearchKey } from '../../../../src/App/RendererProcess/Sidebar/sidebarSearchKey'

describe("the sidebar search box's placeholder", () => {
  it.each(['home', 'diffs', 'snippets', 'tools', 'keys'])('names the %s panel', (panel) => {
    expect(sidebarSearchKey(panel)).toBe(`savedDiffs.searchIn.${panel}`)
  })

  it('falls back to Home for a panel it does not know', () => {
    expect(sidebarSearchKey('elsewhere')).toBe('savedDiffs.searchIn.home')
  })
})
