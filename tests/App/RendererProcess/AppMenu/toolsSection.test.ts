import { describe, expect, it, vi } from 'vitest'
import { toolsSection } from '../../../../src/App/RendererProcess/AppMenu/toolsSection'
import { TOOLS, TOOL_GROUPS } from '../../../../src/Modules/TextTools/renderer'
import { t } from '../../../../src/Shared/Ui/Locale/t'

const section = toolsSection(vi.fn<(action: string) => void>())
const leaves = section.items.flatMap((group) => group.items ?? [])

describe('the in-app Tools menu', () => {
  it('names every tool as its tile does', () => {
    const tileNames = TOOLS.map((tool) => t(tool.nameKey))
    expect(
      leaves.map((leaf) => leaf.label ?? '').filter((label) => !tileNames.includes(label))
    ).toEqual([])
    expect(leaves.map((leaf) => leaf.label)).toContain('JWT')
  })

  it('names its groups as the Tools panel does, in the menu’s Title Case', () => {
    const panelGroups = TOOL_GROUPS.map((group) => t(group.labelKey).toLowerCase())
    expect(section.items.map((group) => (group.label ?? '').toLowerCase())).toEqual(panelGroups)
  })

  it('keeps a tool’s longer name as an alias only', () => {
    const aliased = leaves.filter((leaf) => leaf.aliases?.length !== 0)
    expect(aliased.map((leaf) => [leaf.label, leaf.aliases])).toEqual([
      ['URL', ['URL Encode / Decode']],
      ['Epoch', ['Epoch / Date']],
      ['Checksum', ['Checksum / Hash']],
      ['JWT', ['JWT Decode']],
      ['Regex', ['Regex Tester']],
      ['Encrypt', ['Encrypt / Decrypt']]
    ])
  })

  it('dispatches the tool’s own action, with its shortcut where it has one', () => {
    const dispatch = vi.fn<(action: string) => void>()
    const built = toolsSection(dispatch).items.flatMap((group) => group.items ?? [])
    built.find((leaf) => leaf.label === 'Encrypt')?.run?.()
    expect(dispatch).toHaveBeenCalledWith('tools-crypt')
    expect(built.filter((leaf) => leaf.keys !== undefined).map((leaf) => leaf.label)).toEqual([
      'Base64',
      'JSON',
      'XML',
      'Lines',
      'UUID',
      'Encrypt'
    ])
  })
})
