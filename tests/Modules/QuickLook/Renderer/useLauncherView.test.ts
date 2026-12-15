import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { useLauncher } from '../../../../src/Modules/QuickLook/Renderer/useLauncher'
import {
  type ViewPorts,
  useLauncherView
} from '../../../../src/Modules/QuickLook/Renderer/useLauncherView'

const FULL = { width: 760, height: 480 }

let frames: FrameRequestCallback[] = []

beforeEach(() => {
  frames = []
  vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback): number => {
    frames.push(frame)
    return frames.length
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function viewOver(
  over: Partial<ViewPorts> = {},
  isCompact = true
): ReturnType<typeof useLauncherView> & {
  readonly launcher: ReturnType<typeof useLauncher>
  readonly copied: string[]
} {
  const copied: string[] = []
  const launcher = useLauncher({
    library: {
      reload: (): void => undefined,
      load: async () => Promise.resolve('body'),
      create: async () => Promise.resolve('kept'),
      update: async () => Promise.resolve(null)
    },
    sources: {
      snippetRows: () => [{ kind: 'snippet', id: 'notes', name: 'Notes', lang: 'sql' }],
      toolRows: () => [
        { kind: 'command', id: 'json', name: 'JSON', panel: 'json', groupKey: 'toolGroups.format' }
      ],
      recentTools: () => [],
      isLibraryUnreadable: () => false
    },
    languages: { detect: () => 'plaintext', resolve: (chosen) => chosen },
    handoff: {
      load: async () => Promise.resolve('body'),
      copyText: async (text) => {
        copied.push(text)
        return Promise.resolve({ ok: true })
      },
      hide: (): void => undefined
    },
    sizing: { isCompact: () => isCompact, fullSize: () => FULL, fit: (): void => undefined },
    openInMain: (): void => undefined
  })
  const view = useLauncherView(launcher, { isOverlay: true, toolOutput: () => null, ...over })
  return Object.assign(view, { launcher, copied })
}

const openTool = (view: ReturnType<typeof viewOver>): void => {
  const { launcher } = view
  launcher.choose(launcher.results.value.findIndex((row) => row.kind === 'tools'))
  launcher.choose(launcher.results.value.findIndex((row) => row.id === 'json'))
}

describe('the footer of each mode', () => {
  it('names the selected row over the list, and what was copied once a copy lands', async () => {
    const view = viewOver()
    expect(view.rowsFooter.value.crumb).toEqual({ key: 'quickLookFooter.snippet', lang: 'sql' })
    await view.launcher.copy(view.launcher.selected.value)
    expect(view.rowsFooter.value.crumb).toEqual({ key: 'quickLookFooter.copied', name: 'Notes' })
  })

  it('names the group of the open tool, nothing with none open, and is fixed for the sheet', () => {
    const view = viewOver()
    expect(view.toolFooter.value.crumb).toBeNull()
    openTool(view)
    expect(view.toolFooter.value.crumb).toEqual({ key: 'toolGroups.format' })
    expect(view.composeFooter.hints.map((hint) => hint.labelKey)).toEqual([
      'common.save',
      'quickLookFooter.openInApp'
    ])
  })
})

describe('the size of the card', () => {
  it('is set on the card in the still window of the overlay route', async () => {
    const view = viewOver()
    expect(view.cardStyle.value).toEqual({ width: '760px', height: '70px' })
    view.launcher.card.showFull()
    await nextTick()
    expect(view.cardStyle.value).toEqual({ width: '760px', height: '480px' })
  })

  it('is left to the window on the resized route', () => {
    expect(viewOver({ isOverlay: false }).cardStyle.value).toBeUndefined()
  })
})

describe('the shelf toggle', () => {
  it('shows the shelf from the field alone, and hides it again', () => {
    const view = viewOver()
    expect(view.shelf.value).toBe('hidden')
    view.toggleShelf()
    expect([view.shelf.value, view.launcher.card.size.value.kind]).toEqual(['shown', 'full'])
    view.toggleShelf()
    expect([view.shelf.value, view.launcher.card.size.value.kind]).toEqual(['hidden', 'bare'])
  })

  it('is gone while something is typed, and on a card that never starts compact', async () => {
    const view = viewOver()
    view.launcher.query.value = 'no'
    await nextTick()
    expect(view.shelf.value).toBeNull()
    expect(viewOver({}, false).shelf.value).toBeNull()
  })
})

describe('the entrance', () => {
  it('holds the start state for two frames, so the card animates in from it', () => {
    const view = viewOver()
    view.enter()
    expect(view.isEntering.value).toBe(true)
    frames.shift()?.(0)
    expect(view.isEntering.value).toBe(true)
    frames.shift()?.(0)
    expect([view.isEntering.value, frames]).toEqual([false, []])
  })
})

describe('the two keys of an open tool', () => {
  it('copy its output under its name, or keep it as a new snippet', async () => {
    const output = { text: '{"a": 1}', language: 'json' }
    const view = viewOver({ toolOutput: () => output })
    openTool(view)
    view.takeToolOutput()
    await vi.waitFor(() => {
      expect(view.launcher.copyCue.value).toEqual({ name: 'JSON' })
    })
    expect(view.copied).toEqual(['{"a": 1}'])
    view.keepToolOutput()
    expect([
      view.launcher.convertTool.value,
      view.launcher.compose.body.value,
      view.launcher.compose.language.value
    ]).toEqual([null, '{"a": 1}', 'json'])
  })

  it('take output with no tool open under no name', async () => {
    const view = viewOver({ toolOutput: () => ({ text: 'x', language: 'plaintext' }) })
    view.takeToolOutput()
    await vi.waitFor(() => {
      expect(view.launcher.copyCue.value).toEqual({ name: '' })
    })
  })

  it('do nothing where the tool holds nothing worth keeping', () => {
    const view = viewOver()
    openTool(view)
    view.takeToolOutput()
    view.keepToolOutput()
    expect([view.copied, view.launcher.convertTool.value?.id]).toEqual([[], 'json'])
  })
})
