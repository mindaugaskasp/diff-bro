import { describe, expect, it } from 'vitest'
import { editorPane } from '../../../../src/App/RendererProcess/ImageExport/editorPane'

type Editor = Parameters<typeof editorPane>[0]

interface Picked {
  readonly startLineNumber: number
  readonly endLineNumber: number
  readonly isEmpty: () => boolean
}

const isEditor = (fake: object): fake is Editor => 'getSelection' in fake

function fakeEditor(picked: Picked | null, scrolled: number[]): Editor {
  const node = document.createElement('div')
  const fake = {
    ['getSelection']: (): Picked | null => picked,
    ['getTopForLineNumber']: (line: number): number => line * 18,
    ['getScrollHeight']: (): number => 900,
    ['getLayoutInfo']: (): { height: number } => ({ height: 300 }),
    ['getScrollTop']: (): number => 36,
    setScrollTop: (top: number): void => {
      scrolled.push(top)
    },
    ['getDomNode']: (): HTMLElement => node,
    onDidChangeCursorSelection: (listener: () => void): void => {
      listener()
    }
  }
  if (!isEditor(fake)) throw new Error('not an editor')
  return fake
}

describe('editorPane', () => {
  it('reads the lines picked, and none where nothing is', () => {
    const picked = { startLineNumber: 2, endLineNumber: 4, isEmpty: (): boolean => false }
    expect(editorPane(fakeEditor(picked, [])).selection()).toEqual({
      startLine: 2,
      endLine: 4,
      isEmpty: false
    })
    expect(editorPane(fakeEditor(null, [])).selection()).toBeNull()
  })

  it('measures and scrolls the pane through the editor', () => {
    const scrolled: number[] = []
    const pane = editorPane(fakeEditor(null, scrolled))
    pane.scrollTo(72)
    const measured = [pane.topOfLine(3), pane.scrollHeight(), pane.viewHeight(), pane.scrollTop()]
    expect([...measured, scrolled]).toEqual([54, 900, 300, 36, [72]])
    expect(pane.element?.()).toBeInstanceOf(HTMLDivElement)
  })

  it('tells when the selection changes', () => {
    const heard: string[] = []
    editorPane(fakeEditor(null, [])).onSelectionChange?.(() => heard.push('changed'))
    expect(heard).toEqual(['changed'])
  })
})
