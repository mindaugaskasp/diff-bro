import { describe, expect, it } from 'vitest'
import ToolsSection from '../../../../../src/Modules/TextTools/Renderer/ToolRegistry/ToolsSection.vue'
import { type Panel, mountPart, textOf } from '../ToolPanel/toolPanel'
import { type ToolsWorld, openToolsWorld } from './toolsWorld'

const names = (section: Panel): string[] =>
  [...section.root.querySelectorAll('.tt-name')].map((name) => textOf(name))

function mountSection(world: ToolsWorld, search?: string): Panel {
  return mountPart(ToolsSection, {
    store: world.store,
    runCommand: world.runCommand,
    ...(search === undefined ? {} : { search })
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

  it('says nothing matched, and asks to clear the search', () => {
    const section = mountSection(openToolsWorld(), 'zzzz')
    expect(names(section)).toEqual([])
    expect(textOf(section.find('.no-matches'))).toContain('No matches')
    section.find('.no-matches button').click()
    expect(section.emissions('clearSearch')).toEqual([[]])
  })
})
