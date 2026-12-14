import { describe, expect, it } from 'vitest'
import { namedTools } from '../../../../../src/Modules/TextTools/Domain/ToolRegistry/namedTools'
import ToolTiles from '../../../../../src/Modules/TextTools/Renderer/ToolRegistry/ToolTiles.vue'
import { t } from '../../../../../src/Shared/Ui/Locale/t'
import { type Panel, mountPart, textOf } from '../ToolPanel/toolPanel'
import { type ToolsWorld, openToolsWorld } from './toolsWorld'

function mountTiles(world: ToolsWorld): Panel {
  return mountPart(ToolTiles, {
    tools: namedTools(world.store.rows, t),
    store: world.store,
    runCommand: world.runCommand
  })
}

const heads = (tiles: Panel): string[] => tiles.findAll('.tt-head').map((head) => textOf(head))

describe('ToolTiles', () => {
  it('groups the tools under their kind, each tile tipped with what it does', () => {
    const tiles = mountTiles(openToolsWorld())
    expect(heads(tiles)).toEqual(['Encode', 'Format', 'Generate', 'Inspect', 'Secure & apply'])
    const tile = tiles.find('.tt-tile')
    expect(tile.dataset['tip']).toBe(
      'Encode text as Base64, or paste Base64 to read what it holds.'
    )
    expect(tiles.find('.tt-head .tt-dot').dataset['hue']).toBe('encode')
  })

  it('opens a tool from its tile', () => {
    const world = openToolsWorld()
    mountTiles(world).find('.tt-tile').click()
    expect(world.ran).toEqual(['tools-base64'])
  })

  it('pins a tool to a group of its own above the rest, and unpins it', async () => {
    const world = openToolsWorld()
    const tiles = mountTiles(world)
    const pin = tiles.find('.tt-pin')
    expect(pin.getAttribute('aria-label')).toBe('Pin Base64 to the top')
    pin.click()
    expect(world.store.pinned).toEqual(['base64'])
    tiles.unmount()
    const pinned = mountTiles(world)
    await pinned.settle()
    expect(heads(pinned)[0]).toBe('Pinned')
    expect(pinned.find('.tt-head svg.tt-star', SVGElement).innerHTML).not.toBe('')
    const unpin = pinned.find('.tt-pin.on')
    expect(unpin.getAttribute('aria-pressed')).toBe('true')
    expect(unpin.getAttribute('aria-label')).toBe('Unpin')
    unpin.click()
    expect(world.store.pinned).toEqual([])
  })

  it('tips a tile with no description with its name', () => {
    const world = openToolsWorld()
    const [first] = namedTools(world.store.rows, t)
    if (!first) throw new Error('no tools')
    const tiles = mountPart(ToolTiles, {
      tools: [{ ...first, descKey: '' }],
      store: world.store,
      runCommand: world.runCommand
    })
    expect(tiles.find('.tt-tile').dataset['tip']).toBe('Base64')
  })

  it('says no tool matches when there are none', () => {
    const world = openToolsWorld()
    const tiles = mountPart(ToolTiles, {
      tools: [],
      store: world.store,
      runCommand: world.runCommand
    })
    expect(textOf(tiles.find('.tt-empty'))).toBe('No tools match — try removing a filter.')
  })
})
