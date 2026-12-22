import { describe, expect, it } from 'vitest'
import AddCodeDialog from '../../../../src/Modules/LAN/Renderer/AddCodeDialog.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { ANA_FP, type LanWorld, lanWorld } from './lanStoreFake'
import type { PairingShown } from '../../../../src/Modules/LAN/Renderer/PairingShown'

const adding = (stage: string): PairingShown => ({
  id: 'request-1',
  role: 'adder',
  stage,
  fp: ANA_FP,
  name: 'Ana'
})

type Shown = LanWorld & ReturnType<typeof mountComponent>

function shown(stage: string): Shown {
  const world = lanWorld()
  const pairing = adding(stage)
  world.store.pairing = pairing
  const { store, pinia } = world
  return { ...world, ...mountComponent(AddCodeDialog, { store, pairing }, { pinia }) }
}

async function typeCode(mounted: Shown, text: string): Promise<void> {
  const input = mounted.find('[data-testid="lan-code-input"]', HTMLInputElement)
  input.value = text
  input.dispatchEvent(new Event('input'))
  await mounted.settle()
}

const addButton = (mounted: Shown): HTMLButtonElement =>
  mounted.find('button[type="submit"]', HTMLButtonElement)

const submit = (mounted: Shown): void => {
  mounted.find('form').dispatchEvent(new Event('submit'))
}

const cellTexts = (mounted: Shown): (string | null)[] =>
  mounted.findAll('.code-cell').map((cell) => cell.textContent)

const nextIndex = (mounted: Shown): number =>
  mounted.findAll('.code-cell').findIndex((cell) => cell.classList.contains('is-next'))

describe('AddCodeDialog', () => {
  it('draws six empty boxes in two hidden groups of three, the first one next', () => {
    const mounted = shown('enter-code')
    const groups = mounted.findAll('.code-boxes > .code-group')
    expect(groups.map((group) => group.getAttribute('aria-hidden'))).toEqual(['true', 'true'])
    expect(groups.map((group) => group.querySelectorAll('.code-cell').length)).toEqual([3, 3])
    expect(cellTexts(mounted)).toEqual(['', '', '', '', '', ''])
    expect(nextIndex(mounted)).toBe(0)
  })

  it('shows each typed character in its box, in capitals, with the box after them next', async () => {
    const mounted = shown('enter-code')
    await typeCode(mounted, 'k7m')
    expect(cellTexts(mounted)).toEqual(['K', '7', 'M', '', '', ''])
    expect(nextIndex(mounted)).toBe(3)
  })

  it('fills no box with a space, a dash or a character outside the code', async () => {
    const mounted = shown('enter-code')
    await typeCode(mounted, 'a-0 b!')
    expect(cellTexts(mounted)).toEqual(['A', 'B', '', '', '', ''])
    expect(nextIndex(mounted)).toBe(2)
  })

  it('marks no box next once all six are filled', async () => {
    const mounted = shown('enter-code')
    await typeCode(mounted, 'abc 234')
    expect(cellTexts(mounted)).toEqual(['A', 'B', 'C', '2', '3', '4'])
    expect(nextIndex(mounted)).toBe(-1)
  })

  it('keeps one labelled field under the boxes', () => {
    const mounted = shown('enter-code')
    const input = mounted.find('.code-boxes > input#lan-code.code-input', HTMLInputElement)
    expect(input.dataset['testid']).toBe('lan-code-input')
    expect(input.maxLength).toBe(9)
    expect(input.getAttribute('autocomplete')).toBe('off')
    expect(input.getAttribute('spellcheck')).toBe('false')
    expect(input.hasAttribute('placeholder')).toBe(false)
    expect(mounted.find('label[for="lan-code"]').textContent).toBe('Pairing code')
  })

  it('adds with a whole code once the holder is showing it', async () => {
    const mounted = shown('enter-code')
    expect(mounted.find('.dialog h3').textContent).toBe('Add Ana')
    expect(addButton(mounted).disabled).toBe(true)
    await typeCode(mounted, 'abc 234')
    expect(addButton(mounted).disabled).toBe(false)
    submit(mounted)
    expect(mounted.main.asked).toEqual([['lan:submitCode', { id: 'request-1', code: 'abc 234' }]])
  })

  it('sends nothing for a code that is not whole', async () => {
    const mounted = shown('enter-code')
    await typeCode(mounted, 'abc')
    submit(mounted)
    expect(mounted.main.asked).toEqual([])
  })

  it('sends nothing while it is still connecting', async () => {
    const mounted = shown('connecting')
    await typeCode(mounted, 'ABC234')
    expect(addButton(mounted).disabled).toBe(true)
    submit(mounted)
    expect(mounted.main.asked).toEqual([])
  })

  it('pastes the code from the clipboard', async () => {
    const mounted = shown('enter-code')
    mounted.find('button.paste').click()
    await mounted.settle()
    expect(mounted.find('[data-testid="lan-code-input"]', HTMLInputElement).value).toBe('ABC234')
    expect(mounted.findAll('.dialog-note')[1]?.textContent).toBe(
      'A wrong code cancels the request.'
    )
  })

  it('says when the clipboard holds no code, until something is typed', async () => {
    const mounted = shown('enter-code')
    mounted.main.refusals.set('lan:pasteCode', 'no-code')
    mounted.find('button.paste').click()
    await mounted.settle()
    const note = (): string | null | undefined => mounted.findAll('.dialog-note')[1]?.textContent
    expect(note()).toBe('The clipboard doesn’t hold a pairing code.')
    await typeCode(mounted, 'A')
    expect(note()).toBe('A wrong code cancels the request.')
  })

  it.each([
    ['Cancel', '.btn-ghost'],
    ['the close button', '.dialog-close']
  ])('cancels the request on %s', (_name, selector) => {
    const mounted = shown('enter-code')
    mounted.find(selector).click()
    expect(mounted.store.pairing).toBeNull()
    expect(mounted.main.asked).toEqual([['lan:cancel', { id: 'request-1' }]])
  })
})
