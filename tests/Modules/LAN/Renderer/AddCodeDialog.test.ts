import { describe, expect, it } from 'vitest'
import AddCodeDialog from '../../../../src/Modules/LAN/Renderer/AddCodeDialog.vue'
import type { PairingShown } from '../../../../src/Modules/LAN/Renderer/LanStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { ANA_FP, type LanWorld, lanWorld } from './lanStoreFake'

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

describe('AddCodeDialog', () => {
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
