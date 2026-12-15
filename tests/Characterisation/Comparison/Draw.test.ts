import { beforeEach, describe, expect, it, vi } from 'vitest'
import { EDITOR_THEME, editorOptions, renderMermaid, warmMermaid } from './drawSubject'

interface Drawing {
  readonly id: string
  readonly code: string
  readonly isHolderAttached: boolean
  readonly holderStyle: string
}

const mermaid = vi.hoisted(() => {
  const state: {
    setups: Record<string, unknown>[]
    drawings: Drawing[]
    fault: Error | null
    holders: HTMLElement[]
  } = { setups: [], drawings: [], fault: null, holders: [] }
  return {
    state,
    module: {
      default: {
        initialize: (config: Record<string, unknown>): void => {
          state.setups.push(config)
        },
        render: async (id: string, code: string, holder: HTMLElement): Promise<{ svg: string }> => {
          state.holders.push(holder)
          state.drawings.push({
            id,
            code,
            isHolderAttached: holder.isConnected,
            holderStyle: holder.style.cssText
          })
          if (state.fault) throw state.fault
          return Promise.resolve({ svg: `<svg>${code}</svg>` })
        }
      }
    }
  }
})

vi.mock('mermaid', () => mermaid.module)

const { state } = mermaid

beforeEach(() => {
  Object.assign(state, { setups: [], drawings: [], fault: null, holders: [] })
})

describe('a diagram drawn', () => {
  it('is the SVG Mermaid drew of the source', async () => {
    expect(await renderMermaid('flowchart TD\n  A --> B', 'light')).toBe(
      '<svg>flowchart TD\n  A --> B</svg>'
    )
  })

  it('is drawn of the source without its fence or the space around it', async () => {
    await renderMermaid('\n```mermaid\nflowchart TD\n  A --> B\n```\n', 'light')
    await renderMermaid('  pie title Pets  \n', 'light')
    expect(state.drawings.map((drawing) => drawing.code)).toEqual([
      'flowchart TD\n  A --> B',
      'pie title Pets'
    ])
  })

  it('sets Mermaid up strictly before every drawing, in the theme of the mode', async () => {
    await renderMermaid('pie', 'dark')
    await renderMermaid('pie', 'light')
    const strict = {
      startOnLoad: false,
      securityLevel: 'strict',
      suppressErrorRendering: true,
      flowchart: { htmlLabels: false }
    }
    expect(state.setups.slice(-2)).toEqual([
      { ...strict, theme: 'dark' },
      { ...strict, theme: 'default' }
    ])
  })

  it('is measured in a holder out of the flow, which is gone afterwards', async () => {
    await renderMermaid('pie', 'light')
    const [drawing] = state.drawings
    expect(drawing?.isHolderAttached).toBe(true)
    expect(drawing?.holderStyle).toBe(
      'position: fixed; top: 0px; left: 0px; visibility: hidden; pointer-events: none;'
    )
    expect(state.holders[0]?.isConnected).toBe(false)
  })

  it('has an id of its own, safe in a selector', async () => {
    await renderMermaid('pie', 'light')
    await renderMermaid('pie', 'light')
    const [first, second] = state.drawings.map((drawing) => drawing.id)
    expect(first).toMatch(/^mermaid-\d+$/u)
    expect(second).not.toBe(first)
  })

  it('fails with Mermaid’s own fault, and still leaves no holder behind', async () => {
    state.fault = new Error('Parse error on line 2')
    await expect(renderMermaid('flowchart\n  -->', 'light')).rejects.toThrow(
      'Parse error on line 2'
    )
    expect(state.holders[0]?.isConnected).toBe(false)
    expect(document.body.childElementCount).toBe(0)
  })
})

describe('Mermaid loaded ahead of need', () => {
  it('is set up strictly, and marks when it is there', async () => {
    performance.clearMarks('mermaid-ready')
    await warmMermaid()
    expect(performance.getEntriesByName('mermaid-ready')).toHaveLength(1)
    expect(state.drawings).toEqual([])
  })

  it('is loaded once, however often it is asked for', async () => {
    await warmMermaid()
    await renderMermaid('pie', 'light')
    await warmMermaid()
    expect(state.setups.map((setup) => setup['theme'])).toEqual(['default'])
  })

  it('never fails, even where the chunk cannot be loaded', async () => {
    vi.resetModules()
    vi.doMock('mermaid', () => {
      throw new Error('no such chunk')
    })
    const fresh = await import('./drawSubject')
    performance.clearMarks('mermaid-ready')
    await expect(fresh.warmMermaid()).resolves.toBeUndefined()
    expect(performance.getEntriesByName('mermaid-ready')).toHaveLength(0)
    vi.doUnmock('mermaid')
  })
})

const SPLIT = { isSideBySide: true, shouldIgnoreTrimWhitespace: false }

describe('the options a diff editor is created with', () => {
  it('are the comparison’s: read only, in the app’s own theme, with no size of its own', () => {
    expect(editorOptions(SPLIT)).toEqual({
      theme: EDITOR_THEME,
      automaticLayout: true,
      readOnly: true,
      editContext: false,
      originalEditable: false,
      renderSideBySide: true,
      useInlineViewWhenSpaceIsLimited: false,
      wordWrap: 'off',
      diffWordWrap: 'off',
      ignoreTrimWhitespace: false,
      scrollBeyondLastLine: false,
      contextmenu: false,
      scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10, useShadows: false },
      minimap: { enabled: false },
      renderOverviewRuler: false
    })
    expect(EDITOR_THEME).toBe('diffbro')
  })

  it('follow the view: one column or two, and whether space at a line’s ends counts', () => {
    const inline = editorOptions({ isSideBySide: false, shouldIgnoreTrimWhitespace: true })
    expect([inline['renderSideBySide'], inline['ignoreTrimWhitespace']]).toEqual([false, true])
  })

  it('wrap, and go to one column below a width, only for a narrow pane that asks', () => {
    const narrow = editorOptions({ ...SPLIT, shouldWrap: true, inlineBelow: 640 })
    expect(narrow).toMatchObject({
      wordWrap: 'on',
      diffWordWrap: 'on',
      useInlineViewWhenSpaceIsLimited: true,
      renderSideBySideInlineBreakpoint: 640
    })
    expect(editorOptions({ ...SPLIT, inlineBelow: 0 })).not.toHaveProperty(
      'renderSideBySideInlineBreakpoint'
    )
    expect(editorOptions({ ...SPLIT, shouldWrap: false })['wordWrap']).toBe('off')
  })
})
