import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { identiconCells } from '../../../../src/Modules/Sharing/Domain/PublicKey/identiconCells'
import type { Recipient } from '../../../../src/Modules/Sharing/Renderer/Recipient'
import TrustedKeyRow from '../../../../src/Modules/Sharing/Renderer/TrustedKeyRow.vue'
import { presentOf } from '../../../../src/Shared/Kernel/presentOf'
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

const menuOf = (): HTMLElement | null => document.body.querySelector<HTMLElement>('.rcm')

async function openMenu(row: Row): Promise<void> {
  const pressed = new MouseEvent('contextmenu', {
    bubbles: true,
    cancelable: true,
    clientX: 40,
    clientY: 50
  })
  row.find('li.key').dispatchEvent(pressed)
  await nextTick()
}

async function pickFromMenu(row: Row, action: string): Promise<void> {
  await openMenu(row)
  document.body.querySelector<HTMLElement>(`.rcm [data-action="${action}"]`)?.click()
  await nextTick()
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

  it('draws the picture the fingerprint makes, and no buttons that wait for a hover', () => {
    const row = mountComponent(TrustedKeyRow, { entry: ANA })
    const lit = [...row.find('.key-mark').children].map((cell) => cell.classList.contains('on'))
    expect(lit).toEqual(identiconCells('fp-ana'))
    expect(row.findAll('.key-acts, button.icon')).toEqual([])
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

  it('commits the name on blur', async () => {
    const row = mountComponent(TrustedKeyRow, { entry: ANA })
    const field = await editing(row, 'button.label')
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
})

describe('TrustedKeyRow, its menu', () => {
  it('opens where the row was right-clicked, with removal apart and in the danger style', async () => {
    const row = mountComponent(TrustedKeyRow, { entry: ANA })
    expect(menuOf()).toBeNull()
    await openMenu(row)
    const menu = presentOf(menuOf(), 'the row menu')
    expect([menu.style.left, menu.style.top]).toEqual(['40px', '50px'])
    expect(menu.getAttribute('aria-label')).toBe(t('rowMenu.label'))
    const shown = [...menu.children].map((child) =>
      child.classList.contains('ctx-sep') ? '—' : child.textContent.trim()
    )
    expect(shown).toEqual(['Rename', 'Edit Email', 'Copy Fingerprint', '—', 'Remove…'])
    const dangers = [...menu.querySelectorAll('.danger')].map((found) => found.textContent.trim())
    expect(dangers).toEqual(['Remove…'])
  })

  it('keeps Escape for itself while open, as a row being edited does', async () => {
    const row = mountComponent(TrustedKeyRow, { entry: ANA })
    await openMenu(row)
    expect(row.emissions('editing')).toEqual([[true]])
    menuOf()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()
    expect(menuOf()).toBeNull()
    expect(row.emissions('editing')).toEqual([[true], [false]])
  })

  it.each([
    ['rename', t('share.trustedKeyRow.nameForThisKey'), 'Ben'],
    ['email', t('share.trustedKeyRow.emailAddressForThisKey'), 'ben@x.io']
  ])('starts the edit in place from %s, with the field focused', async (action, label, kept) => {
    const row = mountComponent(TrustedKeyRow, { entry: BEN })
    await pickFromMenu(row, action)
    const field = row.find('input.inline-edit', HTMLInputElement)
    expect(field.getAttribute('aria-label')).toBe(label)
    expect(field.value).toBe(kept)
    expect(document.activeElement).toBe(field)
    expect(menuOf()).toBeNull()
    expect(row.emissions('editing')).toEqual([[true], [true], [false]])
  })

  it('asks for the fingerprint to be copied', async () => {
    const row = mountComponent(TrustedKeyRow, { entry: ANA })
    await pickFromMenu(row, 'copy')
    expect(row.emissions('copy')).toEqual([[]])
    expect(row.emissions('remove')).toEqual([])
  })

  it('asks to stop trusting the key', async () => {
    const row = mountComponent(TrustedKeyRow, { entry: ANA })
    await pickFromMenu(row, 'remove')
    expect(row.emissions('remove')).toEqual([[]])
    expect(row.emissions('copy')).toEqual([])
  })
})
