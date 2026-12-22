import { describe, expect, it, vi } from 'vitest'
import type { MenuLook } from '../../../../src/App/RendererProcess/AppMenu/MenuLook'
import { viewSection } from '../../../../src/App/RendererProcess/AppMenu/viewSection'

const AT_REST: MenuLook = {
  isSidebarHidden: false,
  isDarkGround: false,
  quickLookKeys: 'Alt+Space'
}

const labelsOf = (look: MenuLook): (string | undefined)[] =>
  viewSection(vi.fn<(action: string) => void>(), look).items.map((entry) => entry.label)

describe('the in-app View menu', () => {
  it('offers to hide a shown sidebar and to show a hidden one, on the same action', () => {
    expect(labelsOf(AT_REST)).toContain('Hide Sidebar')
    expect(labelsOf(AT_REST)).not.toContain('Show Sidebar')
    const dispatch = vi.fn<(action: string) => void>()
    const hidden = viewSection(dispatch, { ...AT_REST, isSidebarHidden: true }).items
    const show = hidden.find((entry) => entry.label === 'Show Sidebar')
    show?.run?.()
    expect(dispatch).toHaveBeenCalledWith('toggle-sidebar')
    expect(hidden.map((entry) => entry.label)).not.toContain('Hide Sidebar')
  })

  it('names the theme it will switch to, never the one that shows', () => {
    expect(labelsOf(AT_REST)).toContain('Switch to Dark Theme')
    expect(labelsOf({ ...AT_REST, isDarkGround: true })).toContain('Switch to Light Theme')
    expect(labelsOf({ ...AT_REST, isDarkGround: true })).not.toContain('Switch to Dark Theme')
  })

  it('shows the Quick Look-up keys as Settings holds them', () => {
    const row = viewSection(vi.fn<(action: string) => void>(), AT_REST).items.find(
      (entry) => entry.label === 'Quick Look-up'
    )
    expect(row?.keys).toBe('Alt+Space')
  })

  it('leaves Toggle Developer Tools as it is', () => {
    expect(labelsOf(AT_REST)).toContain('Toggle Developer Tools')
    expect(labelsOf(AT_REST).filter((label) => label?.startsWith('Toggle'))).toHaveLength(1)
  })
})
