import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MountOptions } from '../../../Shared/Ui/mountComponent'
import { useSettingsStore } from '../../../../src/App/RendererProcess/Settings/useSettingsStore'
import { useTabsStore } from '../../../../src/App/RendererProcess/Tabs/useTabsStore'
import { monaco, resetMonaco } from '../../../Characterisation/Editor/fakeMonaco'
import { actionNamed, buttonReading, openDocument, savedSnippet } from './snippetDocumentDesk'
import { hoverLine, resetGutter } from './snippetDocumentMonaco'

vi.mock('monaco-editor', async (importOriginal) => {
  const fake = await import('./snippetDocumentMonaco')
  return fake.documentMonaco(await importOriginal())
})

type StartAnswer = Awaited<ReturnType<NonNullable<NonNullable<MountOptions['api']>['startRun']>>>

const PYTHON_ON = {
  isEnabled: true,
  path: '/usr/bin/python3',
  version: '3.12.0',
  stopAfterMinutes: 2,
  candidates: []
}
const OFF = { isEnabled: false, path: null, version: null, stopAfterMinutes: 2, candidates: [] }

afterEach(() => {
  resetMonaco()
  resetGutter()
})

describe('SnippetDocument: a rich-markup snippet', () => {
  it('reads a saved Markdown snippet rendered, with its toolbar held', async () => {
    const { mounted } = await openDocument({
      editing: { id: 'sn-1' },
      entries: [savedSnippet({ data: '# Hi', language: 'markdown' })]
    })
    expect(mounted.find('.editor.rendered > .jira-rendered.page h1').textContent.trim()).toBe('Hi')
    expect(mounted.find('.editor.rendered').classList.contains('page')).toBe(true)
    useSettingsStore().setDocumentLayout('column')
    await mounted.settle()
    expect(mounted.find('.editor.rendered').classList.contains('column')).toBe(true)
    expect(mounted.findAll('.format-toolbar .fmt-btn:disabled').length).toBeGreaterThan(0)
    expect(monaco.editors).toEqual([])
  })

  it('reads a saved Jira snippet rendered by Jira’s rules', async () => {
    const { mounted } = await openDocument({
      editing: { id: 'sn-1' },
      entries: [savedSnippet({ data: 'h1. Hi', language: 'jira' })]
    })
    expect(mounted.find('.editor.rendered > .jira-rendered.page h1').textContent.trim()).toBe('Hi')
  })

  it('edits a new Markdown snippet in place, rendered', async () => {
    const { mounted } = await openDocument({
      editing: { id: null, initialContent: '# Hi', initialLanguage: 'markdown' }
    })
    const editor = mounted.find('.rendered-editor')
    expect(editor.querySelector('h1')?.textContent.trim()).toBe('Hi')
    const heading = editor.querySelector('h1')
    if (heading) heading.textContent = 'Hello there'
    editor.dispatchEvent(new Event('input'))
    await mounted.settle()
    expect(mounted.find('.es-counts').textContent).toContain('13 characters')
  })

  it('edits a new Jira snippet in place by Jira’s rules', async () => {
    const { mounted } = await openDocument({
      editing: { id: null, initialContent: 'h1. Hi', initialLanguage: 'jira' }
    })
    expect(mounted.find('.editor.rendered > .rendered-editor.page h1').textContent.trim()).toBe(
      'Hi'
    )
  })

  it('shows the code editor in the plain view', async () => {
    const { mounted } = await openDocument({
      editing: { id: null, initialContent: '# Hi', initialLanguage: 'markdown' }
    })
    buttonReading(mounted, '.es-view button', 'Plain').click()
    await mounted.settle()
    expect(mounted.findAll('.rendered-editor')).toEqual([])
    expect(monaco.editors).toHaveLength(1)
  })
})

describe('SnippetDocument: a secret', () => {
  it('opens masked: no text, no counts, and a press does not edit', async () => {
    const { mounted } = await openDocument({
      editing: { id: 'sn-1' },
      entries: [savedSnippet({ secret: true })]
    })
    expect(mounted.findAll('.secret-mask')).toHaveLength(1)
    expect(mounted.findAll('.editor-status, .edit-cue, .editor')).toEqual([])
    mounted.find('.editor-area').dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    await mounted.settle()
    expect(mounted.find('section.snippet-doc').ariaLabel).toBe('Snippet')
  })

  it('shows its text once revealed', async () => {
    const { mounted } = await openDocument({
      editing: { id: 'sn-1' },
      entries: [savedSnippet({ secret: true })]
    })
    actionNamed(mounted, 'Show').click()
    await mounted.settle()
    expect(mounted.findAll('.secret-mask')).toEqual([])
    expect(monaco.editors.at(-1)?.getValue()).toBe('saved text')
  })
})

describe('SnippetDocument: running a line', () => {
  it('runs the hovered line from the gutter’s play button', async () => {
    const startRun = vi.fn((): Promise<StartAnswer> =>
      Promise.resolve({ ok: true, value: { kind: 'canceled' } })
    )
    const { mounted } = await openDocument({
      editing: { id: null, initialContent: 'print(1)', initialLanguage: 'python' },
      api: {
        runnerStatus: () =>
          Promise.resolve({ ok: true, value: { python: PYTHON_ON, php: OFF, curl: OFF } }),
        startRun
      }
    })
    hoverLine(1)
    await mounted.settle()
    const play = mounted.find('button.run-gutter')
    play.dispatchEvent(new MouseEvent('mouseenter'))
    play.click()
    await mounted.settle()
    expect(startRun).toHaveBeenCalledWith(expect.objectContaining({ code: 'print(1)' }))
    mounted.find('button.run-gutter').dispatchEvent(new MouseEvent('mouseleave'))
    await mounted.settle()
    expect(mounted.findAll('button.run-gutter')).toEqual([])
  })
})

describe('SnippetDocument: a dropped file', () => {
  it('opens a file dropped on the text beside the snippet', async () => {
    const { mounted } = await openDocument({
      editing: { id: null, initialContent: 'kept' },
      api: {
        ['getPathForFile']: () => '/work/b.txt',
        readFile: () => Promise.resolve({ name: 'b.txt', path: '/work/b.txt', content: 'dropped' })
      }
    })
    const drop = new Event('drop', { bubbles: true, cancelable: true })
    Object.defineProperty(drop, 'dataTransfer', { value: { files: [new File(['x'], 'b.txt')] } })
    mounted.find('.editor-area').dispatchEvent(drop)
    await mounted.settle()
    expect(drop.defaultPrevented).toBe(true)
    expect(useTabsStore().tabs.map((tab) => tab.title)).toContain('b.txt')
  })
})
