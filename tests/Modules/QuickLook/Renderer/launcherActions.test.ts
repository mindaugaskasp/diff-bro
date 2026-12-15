import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useLauncher } from '../../../../src/Modules/QuickLook/Renderer/useLauncher'

const CLOSE_ANIM_MS = 160

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

function launcher(
  hide: () => void = (): void => undefined,
  isUnreadable = false
): ReturnType<typeof useLauncher> & {
  readonly opened: { readonly kind: string; readonly id: string }[]
} {
  const opened: { readonly kind: string; readonly id: string }[] = []
  const shown = useLauncher({
    library: {
      reload: (): void => undefined,
      load: async () => Promise.resolve('body'),
      create: async () => Promise.resolve('kept'),
      update: async () => Promise.resolve(null)
    },
    sources: {
      snippetRows: () => [{ kind: 'snippet', id: 'secret', name: 'Secret', isSecret: true }],
      toolRows: () => [
        { kind: 'command', id: 'epoch', name: 'Epoch', panel: 'epoch', groupKey: 'toolGroups.time' }
      ],
      recentTools: () => [],
      isLibraryUnreadable: () => isUnreadable
    },
    languages: { detect: () => 'plaintext', resolve: (chosen) => chosen },
    handoff: {
      load: async () => Promise.resolve('body'),
      copyText: async () => Promise.resolve({ ok: true }),
      hide
    },
    sizing: {
      isCompact: () => true,
      fullSize: () => ({ width: 760, height: 480 }),
      fit: (): void => undefined
    },
    openInMain: (row): void => {
      opened.push(row)
    }
  })
  return Object.assign(shown, { opened })
}

const rowOf = (shown: ReturnType<typeof launcher>, id: string): number =>
  shown.results.value.findIndex((row) => row.id === id)

describe('opening a row in the main window', () => {
  it('sends it only once the card has faded', () => {
    const shown = launcher()
    shown.choose(rowOf(shown, 'secret'))
    expect([shown.isClosing.value, shown.opened]).toEqual([true, []])
    vi.advanceTimersByTime(CLOSE_ANIM_MS)
    expect(shown.opened).toEqual([{ kind: 'snippet', id: 'secret' }])
  })
})

describe('a summons', () => {
  it('mid-fade, draws the card again and drops the hide, even where it keeps a tool open', () => {
    const hidden = vi.fn()
    const shown = launcher(hidden)
    shown.choose(rowOf(shown, '__tools__'))
    shown.choose(rowOf(shown, 'epoch'))
    shown.dismiss()
    vi.advanceTimersByTime(CLOSE_ANIM_MS / 2)
    shown.refresh()
    vi.advanceTimersByTime(CLOSE_ANIM_MS)
    expect([shown.convertTool.value?.id, shown.isClosing.value]).toEqual(['epoch', false])
    expect(hidden).not.toHaveBeenCalled()
  })
})

describe('keeping what a tool made', () => {
  it('shuts the tool and opens the sheet on its output, as a new snippet', () => {
    const shown = launcher()
    shown.choose(rowOf(shown, '__tools__'))
    shown.choose(rowOf(shown, 'epoch'))
    expect(shown.convertTool.value).toEqual({
      id: 'epoch',
      name: 'Epoch',
      panel: 'epoch',
      groupKey: 'toolGroups.time'
    })
    shown.keepAsSnippet('1700000000', 'plaintext')
    expect([
      shown.convertTool.value,
      shown.lastTool.value?.id,
      shown.compose.isComposing.value,
      shown.compose.body.value,
      shown.compose.language.value,
      shown.compose.isEditing.value
    ]).toEqual([null, 'epoch', true, '1700000000', 'plaintext', false])
  })

  it('keeps nothing and starts no sheet over a library that cannot be read', () => {
    const shown = launcher(undefined, true)
    shown.choose(rowOf(shown, 'epoch'))
    shown.keepAsSnippet('1700000000', 'plaintext')
    shown.startCompose()
    expect([shown.convertTool.value?.id, shown.compose.isComposing.value]).toEqual(['epoch', false])
  })
})
