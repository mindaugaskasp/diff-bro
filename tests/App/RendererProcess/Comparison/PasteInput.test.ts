import { describe, expect, it } from 'vitest'
import PasteInput from '../../../../src/App/RendererProcess/Comparison/PasteInput.vue'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

type Shown = ReturnType<typeof mountComponent>
type Read = Readonly<Record<string, unknown>>

const LEFT = 0
const RIGHT = 1

function readingApi(read: Read): Partial<Window['api']> {
  return {
    ['getPathForFile']: (file): string => `/drop/${file.name}`,
    readFile: (): Promise<Read> => Promise.resolve(read)
  }
}

async function mountPaste(read: Read = {}): Promise<Shown> {
  const mounted = mountComponent(PasteInput, {}, { api: readingApi(read) })
  useDiffStore().mode = 'paste'
  await mounted.settle()
  return mounted
}

const column = (mounted: Shown, place: number): HTMLElement =>
  mounted.findAll('.pane-col')[place] ?? document.createElement('div')

function typeInto(field: Element | null, text: string): void {
  if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return
  Object.assign(field, { ['value']: text })
  field.dispatchEvent(new Event('input'))
}

async function dropOn(mounted: Shown, place: number): Promise<void> {
  const dropped = new Event('drop', { bubbles: true, cancelable: true })
  const files = [new File(['x'], 'dropped.txt')]
  Object.defineProperty(dropped, 'dataTransfer', { value: { files } })
  column(mounted, place).dispatchEvent(dropped)
  await mounted.settle()
}

const compareChord = (): KeyboardEvent =>
  new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true, cancelable: true })

describe('PasteInput', () => {
  it('puts the caret in the first text box', async () => {
    const mounted = await mountPaste()
    expect(document.activeElement).toBe(column(mounted, LEFT).querySelector('textarea'))
  })

  it('loads a file dropped on each side into that side, by name', async () => {
    const mounted = await mountPaste({ content: 'a: 1', name: 'a.yaml', path: '/drop/a.yaml' })
    await dropOn(mounted, LEFT)
    await dropOn(mounted, RIGHT)
    const store = useDiffStore()
    expect(store.pasteLeftFile).toEqual({ name: 'a.yaml', content: 'a: 1', path: '/drop/a.yaml' })
    expect(store.pasteRightFile?.name).toBe('a.yaml')
    expect(mounted.findAll('pre.file-view').map((shown) => shown.textContent)).toEqual([
      'a: 1',
      'a: 1'
    ])
  })

  it('loads a dropped file main read no name for as unnamed', async () => {
    const mounted = await mountPaste({ content: 'b: 2' })
    await dropOn(mounted, LEFT)
    await dropOn(mounted, RIGHT)
    expect(useDiffStore().pasteLeftFile?.name).toBe('')
    expect(useDiffStore().pasteRightFile?.name).toBe('')
  })

  it('offers each side a plain small button, in sentence case', async () => {
    const mounted = await mountPaste({ content: 'a: 1', name: 'a.yaml' })
    const labels = (): string[] =>
      mounted.findAll('.pane-head button.btn.btn-sm').map((button) => button.textContent.trim())
    expect(labels()).toEqual(['Load file…', 'Load file…'])
    await dropOn(mounted, LEFT)
    expect(labels()).toEqual(['Use text', 'Load file…'])
    expect(mounted.findAll('.pane-head .link')).toEqual([])
  })

  it('goes back to typed text on a side whose file is let go', async () => {
    const mounted = await mountPaste({ content: 'a: 1', name: 'a.yaml' })
    await dropOn(mounted, LEFT)
    await dropOn(mounted, RIGHT)
    for (const place of [LEFT, RIGHT]) column(mounted, place).querySelector('button')?.click()
    await mounted.settle()
    expect(mounted.findAll('textarea')).toHaveLength(2)
  })

  it('compares what was pasted on both sides', async () => {
    const mounted = await mountPaste()
    const store = useDiffStore()
    Object.assign(store, { pasteLeft: 'one', pasteRight: 'two' })
    await mounted.settle()
    mounted.find('.actions .btn-primary').click()
    await mounted.settle()
    expect(store.left?.content).toBe('one')
    expect(store.right?.content).toBe('two')
  })

  it('compares on Ctrl or Cmd with Enter from either box, and says so on the button', async () => {
    const mounted = await mountPaste()
    const store = useDiffStore()
    const box = column(mounted, RIGHT).querySelector('textarea')
    box?.dispatchEvent(compareChord())
    expect(store.mode).toBe('paste')
    Object.assign(store, { pasteLeft: 'one', pasteRight: 'two' })
    await mounted.settle()
    expect(mounted.find('.actions .btn-primary').dataset['tip']).toBe('Compare (Ctrl+Enter)')
    box?.dispatchEvent(compareChord())
    await mounted.settle()
    expect([store.left?.content, store.right?.content]).toEqual(['one', 'two'])
  })

  it('names each text box for a screen reader by the side it fills', async () => {
    const mounted = await mountPaste()
    expect(mounted.findAll('textarea').map((box) => box.getAttribute('aria-label'))).toEqual([
      'Original',
      'Changed'
    ])
  })

  it('waits for text on both sides before Compare can be pressed', async () => {
    const mounted = await mountPaste()
    const compare = mounted.find('.actions .btn-primary', HTMLButtonElement)
    typeInto(column(mounted, LEFT).querySelector('textarea'), 'one')
    await mounted.settle()
    expect(compare.disabled).toBe(true)
    typeInto(column(mounted, RIGHT).querySelector('textarea'), 'two')
    await mounted.settle()
    expect(compare.disabled).toBe(false)
  })

  it('keeps what is typed into each side and its name', async () => {
    const mounted = await mountPaste()
    for (const [place, text] of [
      [LEFT, 'one'],
      [RIGHT, 'two']
    ] as const) {
      const side = column(mounted, place)
      typeInto(side.querySelector('textarea'), text)
      typeInto(side.querySelector('input.side-name'), `${text}.txt`)
    }
    const store = useDiffStore()
    expect([store.pasteLeft, store.pasteRight]).toEqual(['one', 'two'])
    expect([store.pasteLeftName, store.pasteRightName]).toEqual(['one.txt', 'two.txt'])
  })

  it('loads a picked file into each side', async () => {
    const picked: string[] = []
    const mounted = mountComponent(
      PasteInput,
      {},
      {
        api: {
          openFile: (kind): Promise<Read> => {
            picked.push(kind)
            return Promise.resolve({ name: `${kind}.txt`, content: kind })
          }
        }
      }
    )
    for (const place of [LEFT, RIGHT]) column(mounted, place).querySelector('button')?.click()
    await mounted.settle()
    expect(picked).toEqual(['left', 'right'])
    expect(useDiffStore().pasteRightFile?.name).toBe('right.txt')
  })

  it('takes a file dragged over either side as a drop for that side', async () => {
    const mounted = await mountPaste()
    const refused = [LEFT, RIGHT].map((place) => {
      const over = new Event('dragover', { bubbles: true, cancelable: true })
      column(mounted, place).dispatchEvent(over)
      return over.defaultPrevented
    })
    expect(refused).toEqual([true, true])
  })

  it('puts Cancel first and Compare last, the one primary, in a dialog action row', async () => {
    const mounted = await mountPaste()
    const row = mounted.find('.actions')
    expect(row.classList.contains('dialog-actions')).toBe(true)
    expect([...row.children].map((button) => button.textContent.trim())).toEqual([
      'Cancel',
      'Compare'
    ])
    expect(mounted.findAll('.paste .btn-primary')).toEqual([row.lastElementChild])
    expect(row.firstElementChild?.classList.contains('btn-ghost')).toBe(true)
  })

  it('leaves paste mode on cancel', async () => {
    const mounted = await mountPaste()
    mounted.find('.actions .btn-ghost').click()
    expect(useDiffStore().mode).not.toBe('paste')
  })
})
