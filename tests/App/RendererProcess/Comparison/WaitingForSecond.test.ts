import { afterEach, describe, expect, it, vi } from 'vitest'
import WaitingForSecond from '../../../../src/App/RendererProcess/Comparison/WaitingForSecond.vue'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import type { Comparable } from '../../../../src/Modules/Comparison/renderer'
import { monaco, resetMonaco } from '../../../Characterisation/Editor/fakeMonaco'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

// The view is under test, not the window's Monaco setup.
vi.mock('../../../../src/App/RendererProcess/Editor/monacoReady', () => ({
  monacoReady: async (): Promise<void> => Promise.resolve()
}))

vi.mock('monaco-editor', async (importOriginal) => {
  const fake = await import('../../../Characterisation/Editor/fakeMonaco')
  return fake.monacoModule(await importOriginal())
})

afterEach(resetMonaco)

type Side = 'left' | 'right'
type Shown = ReturnType<typeof mountComponent>

async function waitFor(missing: Side, comparable?: Comparable | null): Promise<Shown> {
  const props = { name: 'old.yaml', missing }
  const mounted = mountComponent(
    WaitingForSecond,
    comparable === undefined ? props : { ...props, comparable }
  )
  await mounted.settle()
  return mounted
}

const paneOrder = (mounted: Shown): string[] =>
  [...mounted.root.querySelectorAll('.wait-pane')].map((pane) =>
    pane.classList.contains('open') ? 'open' : 'loaded'
  )

const shownLanguage = (): string | undefined => monaco.editors.at(-1)?.model.language

describe('WaitingForSecond', () => {
  it('puts the open slot on the side still empty', async () => {
    expect(paneOrder(await waitFor('left'))).toEqual(['open', 'loaded'])
    expect(paneOrder(await waitFor('right'))).toEqual(['loaded', 'open'])
  })

  it('says the empty side is being read once main reads it, in place of its slot', async () => {
    const mounted = await waitFor('right')
    useDiffStore().readingSide = 'right'
    await mounted.settle()
    expect(mounted.find('.wait-pane.reading .pane-status').textContent).toBe('Reading…')
    expect(mounted.findAll('.wait-slot.open')).toEqual([])
  })

  it('asks for the empty side when its slot is pressed', async () => {
    const mounted = await waitFor('right')
    mounted.find('button.wait-slot.open').click()
    expect(mounted.emissions('pick')).toEqual([['right']])
  })

  it('offers to choose a file or to compare with text, in that order, and nothing more', async () => {
    const mounted = await waitFor('left')
    const actions = mounted.findAll('.wait-actions > button.btn')
    expect(actions.map((action) => action.textContent.trim())).toEqual([
      'Choose file',
      'Compare with text'
    ])
    expect(mounted.findAll('.wait-hint')).toEqual([])
  })

  it('asks for the empty side from its Choose file button too', async () => {
    const mounted = await waitFor('left')
    mounted.find('.wait-actions > .choose-file').click()
    expect(mounted.emissions('pick')).toEqual([['left']])
  })

  it('opens the inputs with the loaded side kept from Compare with text', async () => {
    const mounted = await waitFor('right')
    const store = useDiffStore()
    store.receive('left', { path: '/tmp/a.txt', name: 'a.txt', content: 'A' })
    mounted.find('.wait-actions > .compare-text').click()
    expect([store.mode, store.pasteLeftFile?.name]).toEqual(['paste', 'a.txt'])
  })

  it('names a loaded file it cannot show', async () => {
    const mounted = await waitFor('right', { kind: 'tree', root: {} })
    expect(mounted.find('.wait-name').textContent).toBe('old.yaml')
    expect(monaco.editors).toEqual([])
  })

  it('names a text file whose text is missing', async () => {
    const mounted = await waitFor('right', { kind: 'text' })
    expect(mounted.find('.wait-name').textContent).toBe('old.yaml')
  })

  it('shows a loaded text file in its language', async () => {
    const mounted = await waitFor('right', { kind: 'text', text: 'a: 1', language: 'yaml' })
    await vi.waitFor(() => {
      expect(shownLanguage()).toBe('yaml')
    })
    expect(mounted.findAll('[data-testid="single-file-view"]')).toHaveLength(1)
  })

  it('shows a loaded text file of no known language as plain text', async () => {
    await waitFor('right', { kind: 'text', text: 'a: 1' })
    await vi.waitFor(() => {
      expect(monaco.editors.at(-1)?.model.text).toBe('a: 1')
    })
    expect(shownLanguage()).toBe('')
  })
})
