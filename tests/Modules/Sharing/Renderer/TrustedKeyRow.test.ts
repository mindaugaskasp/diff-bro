import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import type { Recipient } from '../../../../src/Modules/Sharing/Renderer/Recipient'
import TrustedKeyRow from '../../../../src/Modules/Sharing/Renderer/TrustedKeyRow.vue'
import { t } from '../../../../src/Shared/Ui/Locale/t'
import { type Mounted, type PropsOf, mountComponent } from '../../../Shared/Ui/mountComponent'

const ANA: Recipient = { fingerprint: 'fp-ana', label: 'Ana', email: null }
const BEN: Recipient = { fingerprint: 'fp-ben', label: 'Ben', email: 'ben@x.io' }

type Row = Mounted<PropsOf<typeof TrustedKeyRow>>

const press = (field: HTMLInputElement, key: string): void => {
  field.dispatchEvent(new KeyboardEvent('keyup', { key }))
}

function typeInto(field: HTMLInputElement, text: string): void {
  Object.assign(field, { value: text })
  field.dispatchEvent(new Event('input'))
}

async function editing(row: Row, opener: string): Promise<HTMLInputElement> {
  row.find(opener).click()
  await nextTick()
  return row.find('input.inline-edit', HTMLInputElement)
}

describe('TrustedKeyRow', () => {
  it('shows the name, the fingerprint and an invitation to add an address', () => {
    const row = mountComponent(TrustedKeyRow, { entry: ANA })
    expect(row.find('button.label').textContent.trim()).toBe('Ana')
    expect(row.find('.fp').textContent).toBe('fp-a na')
    expect(row.find('button.mail').textContent.trim()).toBe(t('trustedKeyRow.addEmail'))
    expect(row.find('button.mail').classList.contains('set')).toBe(false)
    expect(row.findAll('.added-badge')).toEqual([])
    expect(row.find('li.key').classList.contains('added')).toBe(false)
  })

  it('shows a kept address as set', () => {
    const row = mountComponent(TrustedKeyRow, { entry: BEN })
    expect(row.find('button.mail').textContent.trim()).toBe('ben@x.io')
    expect(row.find('button.mail').classList.contains('set')).toBe(true)
  })

  it('marks the key just added', () => {
    const row = mountComponent(TrustedKeyRow, { entry: ANA, isJustAdded: true })
    expect(row.find('li.key').classList.contains('added')).toBe(true)
    expect(row.find('.added-badge').textContent).toBe(t('share.trustedKeyRow.added'))
  })

  it('renames on Enter, trimmed, and says when editing starts and stops', async () => {
    const row = mountComponent(TrustedKeyRow, { entry: ANA })
    const field = await editing(row, 'button.label')
    expect(field.value).toBe('Ana')
    expect(field.getAttribute('aria-label')).toBe(t('share.trustedKeyRow.nameForThisKey'))
    typeInto(field, '  Ana K  ')
    press(field, 'Enter')
    await nextTick()
    expect(row.emissions('rename')).toEqual([['Ana K']])
    expect(row.emissions('editing')).toEqual([[true], [false]])
    expect(row.findAll('input.inline-edit')).toEqual([])
  })

  it('opens the same name field from the rename button, and commits it on blur', async () => {
    const row = mountComponent(TrustedKeyRow, { entry: ANA })
    const field = await editing(row, `button[aria-label="${t('share.trustedKeyRow.rename')}"]`)
    typeInto(field, 'Ana B')
    field.dispatchEvent(new Event('blur'))
    expect(row.emissions('rename')).toEqual([['Ana B']])
  })

  it('drops the edit on Escape, and the blur of the field leaving saves nothing', async () => {
    const row = mountComponent(TrustedKeyRow, { entry: ANA })
    const field = await editing(row, 'button.label')
    typeInto(field, 'Nobody')
    press(field, 'Escape')
    field.dispatchEvent(new Event('blur'))
    await nextTick()
    expect(row.emissions('rename')).toEqual([])
    expect(row.emissions('editing')).toEqual([[true], [false]])
    expect(row.find('button.label').textContent.trim()).toBe('Ana')
  })

  // autofocus is honoured once per page: a field opened a second time never blurred.
  it.each([['button.label'], ['button.mail']])(
    'focuses the field from %s each time it opens, so a click away closes it',
    async (opener) => {
      const row = mountComponent(TrustedKeyRow, { entry: BEN })
      press(await editing(row, opener), 'Escape')
      await nextTick()
      const again = await editing(row, opener)
      expect(document.activeElement).toBe(again)
    }
  )

  it('keeps an address on Enter, starting from an empty field', async () => {
    const row = mountComponent(TrustedKeyRow, { entry: ANA })
    const field = await editing(row, 'button.mail')
    expect(field.value).toBe('')
    expect(field.getAttribute('aria-label')).toBe(t('share.trustedKeyRow.emailAddressForThisKey'))
    typeInto(field, ' ana@x.io ')
    press(field, 'Enter')
    expect(row.emissions('email')).toEqual([['ana@x.io']])
    expect(row.emissions('rename')).toEqual([])
  })

  it('edits a kept address from what it was, and Escape keeps it', async () => {
    const row = mountComponent(TrustedKeyRow, { entry: BEN })
    const field = await editing(row, 'button.mail')
    expect(field.value).toBe('ben@x.io')
    press(field, 'Escape')
    await nextTick()
    expect(row.emissions('email')).toEqual([])
    expect(row.find('button.mail').textContent.trim()).toBe('ben@x.io')
  })

  it('asks to stop trusting the key', () => {
    const row = mountComponent(TrustedKeyRow, { entry: ANA })
    row.find('button.delete').click()
    expect(row.emissions('remove')).toEqual([[]])
  })
})
