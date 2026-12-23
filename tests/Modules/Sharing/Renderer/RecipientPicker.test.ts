import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import type { PickerModel } from '../../../../src/Modules/Sharing/Renderer/PickerModel'
import type { Recipient } from '../../../../src/Modules/Sharing/Renderer/Recipient'
import RecipientPicker from '../../../../src/Modules/Sharing/Renderer/RecipientPicker.vue'
import { type Mounted, type PropsOf, mountComponent } from '../../../Shared/Ui/mountComponent'
import { ANA, BEN, CARA, pickerOver } from './sealingWorld'

type Shown = Mounted<PropsOf<typeof RecipientPicker>>

interface Setting {
  readonly picker: PickerModel
  readonly hasEmailFilter?: boolean
  readonly reachable?: ReadonlySet<string> | null
  readonly isBare?: boolean
}

const mountPicker = (setting: Setting): Shown => mountComponent(RecipientPicker, setting)

const KEYS: Recipient[] = [ANA, BEN, CARA]
const textsOf = (mounted: Shown, selector: string): string[] =>
  mounted.findAll(selector).map((found) => found.textContent.trim())
const field = (mounted: Shown): HTMLInputElement =>
  mounted.find('input[type="search"]', HTMLInputElement)
const boxes = (mounted: Shown): HTMLInputElement[] =>
  mounted.findAll('input[type="checkbox"]').filter((box) => box instanceof HTMLInputElement)

async function type(mounted: Shown, text: string): Promise<void> {
  field(mounted).value = text
  field(mounted).dispatchEvent(new Event('input'))
  await mounted.settle()
}

function press(mounted: Shown, key: string): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, cancelable: true })
  field(mounted).dispatchEvent(event)
  return event
}

const reservedRowsOf = (keys: Recipient[]): string | undefined =>
  mountPicker({ picker: pickerOver(keys) })
    .root.querySelector<HTMLElement>('.rows')
    ?.style.getPropertyValue('--reserved-rows')

describe('RecipientPicker, its rows', () => {
  it('lists every key with its address, or says it has none', () => {
    const mounted = mountPicker({ picker: pickerOver(KEYS) })
    expect(textsOf(mounted, '.rc-name')).toEqual(['Ana', 'Ben', 'Cara'])
    expect(textsOf(mounted, '.rc-mail')).toEqual([
      'ana@example.test',
      'No email',
      'cara@example.test'
    ])
    expect(mounted.find('.rc-mail.none').textContent.trim()).toBe('No email')
    expect(mounted.findAll('.rc-net')).toEqual([])
  })

  it('ticks who is picked and picks or unpicks from the box', async () => {
    const picker = pickerOver(KEYS, [BEN])
    const mounted = mountPicker({ picker })
    expect(boxes(mounted).map((box) => box.checked)).toEqual([false, true, false])
    boxes(mounted)[0]?.dispatchEvent(new Event('change'))
    boxes(mounted)[1]?.dispatchEvent(new Event('change'))
    await mounted.settle()
    expect(picker.selected.value).toEqual(['fp-ana'])
  })

  it('says who is online and who is not, and lets everyone be picked', () => {
    const mounted = mountPicker({ picker: pickerOver(KEYS), reachable: new Set(['fp-ben']) })
    expect(textsOf(mounted, '.rc-net')).toEqual(['Offline', 'Online', 'Offline'])
    expect(mounted.findAll('.rc-net.on').length).toBe(1)
    expect(mounted.findAll('.recipient.off')).toEqual([])
    expect(boxes(mounted).map((box) => box.disabled)).toEqual([false, false, false])
  })

  it('marks the active row as the arrows move it', async () => {
    const mounted = mountPicker({ picker: pickerOver(KEYS) })
    press(mounted, 'ArrowDown')
    await mounted.settle()
    expect(textsOf(mounted, '.recipient.active .rc-name')).toEqual(['Ben'])
  })

  it('starts again at the first row when the query changes', async () => {
    const mounted = mountPicker({ picker: pickerOver(KEYS) })
    press(mounted, 'ArrowDown')
    await type(mounted, 'a')
    expect(textsOf(mounted, '.recipient.active .rc-name')).toEqual(['Ana'])
  })

  it('keeps room for the rows it had before any query, eight at most', () => {
    const many = Array.from({ length: 10 }, (_unused, index) => ({
      fingerprint: `fp-${String(index)}`,
      label: `Key ${String(index)}`,
      email: null
    }))
    expect([reservedRowsOf(KEYS), reservedRowsOf(many)]).toEqual(['3', '8'])
  })

  it('carries what the dialog slots in under the rows', () => {
    const mounted = mountComponent(
      RecipientPicker,
      { picker: pickerOver(KEYS) },
      { slots: { default: () => h('p', { class: 'slotted' }, 'Nearby people') } }
    )
    expect(mounted.find('.rows .slotted').textContent).toBe('Nearby people')
  })
})

describe('RecipientPicker, searching', () => {
  it('narrows the rows to the query, counts them, and clears it again', async () => {
    const picker = pickerOver(KEYS)
    const mounted = mountPicker({ picker })
    expect(mounted.findAll('.field-search button')).toEqual([])
    expect(textsOf(mounted, '.listfoot span')[0]).toBe('3 people')
    expect(field(mounted).placeholder).toBe('Search people…')
    expect(field(mounted).getAttribute('aria-label')).toBe('Search people')
    await type(mounted, 'an')
    expect(textsOf(mounted, '.rc-name')).toEqual(['Ana'])
    expect(textsOf(mounted, '.listfoot span')[0]).toBe('1 of 3')
    mounted.find('.field-search button').click()
    await mounted.settle()
    expect(picker.query.value).toBe('')
    expect(field(mounted).value).toBe('')
  })

  it('says no one matches a query that finds nobody', async () => {
    const mounted = mountPicker({ picker: pickerOver(KEYS) })
    await type(mounted, 'zed')
    expect(mounted.find('.empty').textContent.trim()).toBe('No one matches “zed”.')
    expect(mounted.findAll('.recipients')).toEqual([])
  })

  it('keeps who is picked above the rows, whatever the query', async () => {
    const picker = pickerOver(KEYS, [CARA, ANA])
    const mounted = mountPicker({ picker })
    await type(mounted, 'ben')
    expect(textsOf(mounted, '.chip-name')).toEqual(['Ana', 'Cara'])
    expect(mounted.find('.chip').dataset['tip']).toBe('Remove Ana')
    mounted.find('.chip').click()
    await mounted.settle()
    expect(textsOf(mounted, '.chip-name')).toEqual(['Cara'])
  })

  it('keeps the strip for the picked in place while no one is', async () => {
    const picker = pickerOver(KEYS)
    const mounted = mountPicker({ picker })
    expect(mounted.findAll('.picked')).toHaveLength(1)
    boxes(mounted)[0]?.dispatchEvent(new Event('change'))
    await mounted.settle()
    expect(textsOf(mounted, '.picked .chip-name')).toEqual(['Ana'])
    mounted.find('.chip').click()
    await mounted.settle()
    expect(mounted.findAll('.picked')).toHaveLength(1)
    expect(mounted.findAll('.picked .chip')).toEqual([])
  })

  it('shows only keys with an address while the filter is on', async () => {
    const picker = pickerOver([BEN])
    const mounted = mountPicker({ picker, hasEmailFilter: true })
    const filter = mounted.find('.filterbar > button')
    expect(filter.textContent.trim()).toBe('Has email')
    expect(filter.dataset['tip']).toBe('Show only people with an email address')
    filter.click()
    await mounted.settle()
    expect(filter.classList.contains('active')).toBe(true)
    expect(mounted.find('.empty').textContent.trim()).toBe(
      'No trusted key has an email address yet.'
    )
    filter.click()
    await mounted.settle()
    expect(picker.isEmailOnly.value).toBe(false)
  })

  it('offers no address filter unless asked to', () => {
    const mounted = mountPicker({ picker: pickerOver(KEYS) })
    expect(mounted.findAll('.filterbar > button')).toEqual([])
  })
})

describe('RecipientPicker, keys and its footer', () => {
  it('submits on Enter once someone is picked, and keeps the press', () => {
    const mounted = mountPicker({ picker: pickerOver(KEYS, [ANA]) })
    expect(press(mounted, 'Enter').defaultPrevented).toBe(true)
    expect(mounted.emissions('submit')).toEqual([[]])
  })

  it('lets a key it has no use for through', () => {
    const mounted = mountPicker({ picker: pickerOver(KEYS) })
    expect(press(mounted, 'Enter').defaultPrevented).toBe(false)
    expect(press(mounted, 'a').defaultPrevented).toBe(false)
    expect(mounted.emissions('submit')).toEqual([])
  })

  it('clears a query on Escape before it asks to close', async () => {
    const mounted = mountPicker({ picker: pickerOver(KEYS) })
    await type(mounted, 'an')
    press(mounted, 'Escape')
    await mounted.settle()
    expect(field(mounted).value).toBe('')
    expect(mounted.emissions('close')).toEqual([])
    press(mounted, 'Escape')
    expect(mounted.emissions('close')).toEqual([[]])
  })

  it('counts one person in the singular and asks for another from its button', () => {
    const mounted = mountPicker({ picker: pickerOver([ANA]) })
    expect(textsOf(mounted, '.listfoot span')[0]).toBe('1 person')
    expect(mounted.find('.listfoot button').textContent.trim()).toBe('Add trusted key…')
    mounted.find('.listfoot button').click()
    expect(mounted.emissions('add')).toEqual([[]])
  })

  it('shows only the rows and what is slotted when bare', () => {
    const mounted = mountPicker({ picker: pickerOver([]), isBare: true })
    expect(mounted.findAll('.filterbar, .picked, .listfoot, .empty')).toEqual([])
    expect(mounted.findAll('.recipients li')).toEqual([])
  })
})
