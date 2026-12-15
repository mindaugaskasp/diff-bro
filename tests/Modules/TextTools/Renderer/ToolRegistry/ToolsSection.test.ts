import { describe, expect, it } from 'vitest'
import ToolsSection from '../../../../../src/Modules/TextTools/Renderer/ToolRegistry/ToolsSection.vue'
import { type Panel, mountPart, textOf } from '../ToolPanel/toolPanel'
import { type ToolsWorld, openToolsWorld } from './toolsWorld'

const names = (section: Panel): string[] =>
  [...section.root.querySelectorAll('.tt-name')].map((name) => textOf(name))

function mountSection(world: ToolsWorld, search?: string, tags?: string[]): Panel {
  return mountPart(ToolsSection, {
    store: world.store,
    runCommand: world.runCommand,
    ...(search === undefined ? {} : { search }),
    ...(tags === undefined ? {} : { tags })
  })
}

describe('ToolsSection', () => {
  it('lists every tool when nothing narrows it', () => {
    expect(names(mountSection(openToolsWorld()))).toHaveLength(12)
  })

  it('narrows to tools whose name or kind matches the search, in any case', () => {
    const world = openToolsWorld()
    expect(names(mountSection(world, '  JSO '))).toEqual(['JSON'])
    expect(names(mountSection(world, 'verify'))).toEqual(['Checksum'])
  })

  it('lists nothing while a tag filter is on, and says to remove it', () => {
    const section = mountSection(openToolsWorld(), '', ['work'])
    expect(names(section)).toEqual([])
    expect(textOf(section.find('.tt-empty'))).toBe('No tools match — try removing a filter.')
  })
})
