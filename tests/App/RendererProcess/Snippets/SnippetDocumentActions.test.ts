import { afterEach, describe, expect, it, vi } from 'vitest'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useImageExportStore } from '../../../../src/App/RendererProcess/ImageExport/useImageExportStore'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import { useSnippetStore } from '../../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { resetMonaco } from '../../../Characterisation/Editor/fakeMonaco'
import {
  actionNamed,
  buttonReading,
  openDocument,
  pickMenuRow,
  savedSnippet
} from './snippetDocumentDesk'
import { resetGutter } from './snippetDocumentMonaco'

vi.mock('monaco-editor', async (importOriginal) => {
  const fake = await import('./snippetDocumentMonaco')
  return fake.documentMonaco(await importOriginal())
})

const DIAGRAM = 'graph TD\nA-->B'

afterEach(() => {
  resetMonaco()
  resetGutter()
})

describe('SnippetDocument: copying', () => {
  it('copies the text and flashes the button once the copy landed', async () => {
    const { mounted, copied } = await openDocument({
      editing: { id: 'sn-1' },
      entries: [savedSnippet()]
    })
    actionNamed(mounted, 'Copy').click()
    await mounted.settle()
    expect(copied).toEqual(['saved text'])
    expect(actionNamed(mounted, 'Copy').classList.contains('copied')).toBe(true)
  })

  it('asks for the blanks first, and does not flash', async () => {
    const { mounted, copied } = await openDocument({
      editing: { id: 'sn-1' },
      entries: [savedSnippet({ data: 'Hi {{who}}' })]
    })
    actionNamed(mounted, 'Copy').click()
    await mounted.settle()
    expect(copied).toEqual([])
    expect(useSnippetStore().pendingFill?.content).toBe('Hi {{who}}')
    expect(actionNamed(mounted, 'Copy').classList.contains('copied')).toBe(false)
  })
})

describe('SnippetDocument: formatting and repair', () => {
  it('takes the formatted text into the draft', async () => {
    const { mounted } = await openDocument({
      editing: { id: null, initialContent: '{"a":1}', initialLanguage: 'json' }
    })
    buttonReading(mounted, '#toolbar-doc-actions button', 'Format as JSON').click()
    await mounted.settle()
    expect(mounted.find('.es-counts').textContent).toContain('3 lines')
  })

  it('repairs a new diagram at once', async () => {
    const { mounted } = await openDocument({
      editing: { id: null, initialContent: DIAGRAM, initialLanguage: 'mermaid' }
    })
    await pickMenuRow(mounted, 'Repair')
    expect(useDiffStore().notice).toBe('Nothing to repair.')
  })

  it('asks before repairing a saved diagram, and repairs on Repair', async () => {
    const { mounted } = await openDocument({
      editing: { id: 'sn-1' },
      entries: [savedSnippet({ data: DIAGRAM, language: 'mermaid' })]
    })
    await pickMenuRow(mounted, 'Repair')
    expect(mounted.find('.dialog-note').textContent).toContain('Notes is saved.')
    buttonReading(mounted, '.dialog-actions button', 'Repair').click()
    await mounted.settle()
    expect(mounted.findAll('.dialog-note')).toEqual([])
    expect(useDiffStore().notice).toBe('Nothing to repair.')
  })

  it('leaves a saved diagram alone when the repair is cancelled', async () => {
    const { mounted } = await openDocument({
      editing: { id: 'sn-1' },
      entries: [savedSnippet({ data: DIAGRAM, language: 'mermaid' })]
    })
    await pickMenuRow(mounted, 'Repair')
    buttonReading(mounted, '.dialog-actions button', 'Cancel').click()
    await mounted.settle()
    expect(mounted.findAll('.dialog-note')).toEqual([])
    expect(useDiffStore().notice).toBeFalsy()
  })
})

describe('SnippetDocument: history', () => {
  it('opens and closes the history beside a saved snippet', async () => {
    const { mounted } = await openDocument({
      editing: { id: 'sn-1' },
      entries: [savedSnippet({ history: [{ savedAt: 1, iv: 'iv', data: 'older' }] })]
    })
    await pickMenuRow(mounted, 'History')
    expect(mounted.findAll('aside.hist-panel')).toHaveLength(1)
    mounted.find('.hist-head button').click()
    await mounted.settle()
    expect(mounted.findAll('aside.hist-panel')).toEqual([])
  })
})

describe('SnippetDocument: a diagram', () => {
  it('previews a diagram and opens it in the full viewer', async () => {
    const { mounted } = await openDocument({
      editing: { id: 'sn-1' },
      entries: [savedSnippet({ name: 'Flow', data: DIAGRAM, language: 'mermaid' })]
    })
    mounted.find('.mmd-preview button[data-tip="Open the full, resizable diagram viewer"]').click()
    expect(useUiStore().mermaidView).toEqual({ name: 'Flow', code: DIAGRAM, theme: 'auto' })
  })

  it('stages a picture of a saved diagram', async () => {
    const { mounted } = await openDocument({
      editing: { id: 'sn-1' },
      entries: [savedSnippet({ name: 'Flow', data: DIAGRAM, language: 'mermaid' })]
    })
    actionNamed(mounted, 'Capture').click()
    const pictures = useImageExportStore()
    expect(pictures.isPending).toBe(true)
    await vi.waitFor(() => {
      expect(pictures.snippetStage?.code).toBe(DIAGRAM)
    })
    pictures.markStageFailed()
    await vi.waitFor(() => {
      expect(pictures.isTaking).toBe(false)
    })
  })
})
