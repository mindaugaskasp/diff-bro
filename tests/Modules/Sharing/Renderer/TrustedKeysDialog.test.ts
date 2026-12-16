import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import TrustedKeysDialog from '../../../../src/Modules/Sharing/Renderer/TrustedKeysDialog.vue'
import { t } from '../../../../src/Shared/Ui/Locale/t'
import { type Mounted, type PropsOf, mountComponent } from '../../../Shared/Ui/mountComponent'
import { ANA_OFFER, type KeyWorld, openKeyWorld } from './keyWorld'

type Dialog = Mounted<PropsOf<typeof TrustedKeysDialog>>

const ANA = { fingerprint: 'fp-ana', label: 'Ana', email: null }

async function openDialog(trusted = [ANA]): Promise<[Dialog, KeyWorld]> {
  const world = openKeyWorld()
  world.main.trusted = trusted
  world.store.openTrusted()
  world.store.lastAdded = 'fp-ana'
  const dialog = mountComponent(TrustedKeysDialog, { store: world.store }, { pinia: world.pinia })
  await dialog.settle()
  return [dialog, world]
}

const pressOnWindow = (key: string): void => {
  window.dispatchEvent(new KeyboardEvent('keydown', { key }))
}

const button = (dialog: Dialog, label: string): HTMLElement | undefined =>
  dialog.findAll('button').find((found) => found.textContent.trim() === label)

describe('TrustedKeysDialog', () => {
  it('lists the trusted keys under its title', async () => {
    const [dialog] = await openDialog()
    expect(dialog.find('[role="dialog"]').getAttribute('aria-label')).toBe(
      t('share.trustedKeysDialog.trustedKeys')
    )
    expect(dialog.findAll('li.key .fp').map((print) => print.textContent)).toEqual(['fp-a na'])
    expect(dialog.findAll('p.empty')).toEqual([])
  })

  it('says how to add the first key when there is none', async () => {
    const [dialog] = await openDialog([])
    expect(dialog.find('p.empty').textContent).toBe(
      t('share.trustedKeysDialog.noKeysYet', { ext: '.diffbrokey' })
    )
    expect(dialog.find('p.empty code').textContent).toBe('.diffbrokey')
  })

  it('adds a key, from the clipboard first', async () => {
    const [dialog, world] = await openDialog()
    world.main.clipboard = ANA_OFFER
    button(dialog, t('share.trustedKeysDialog.addKey'))?.click()
    await dialog.settle()
    expect(world.store.pendingKey?.fingerprint).toBe('fp-ana')
    expect(world.store.pendingKey?.source).toBe('clipboard')
  })

  it.each([
    ['Close', '.dialog-actions .btn-ghost'],
    ['the header X', '.dialog-close']
  ])('closes from %s and forgets the key just added', async (_way, selector) => {
    const [dialog, world] = await openDialog()
    dialog.find(selector).click()
    expect(world.store.isTrustedOpen).toBe(false)
    expect(world.store.lastAdded).toBeNull()
  })
})

describe('TrustedKeysDialog and Escape', () => {
  it('closes on Escape, and on no other key', async () => {
    const [, world] = await openDialog()
    pressOnWindow('Enter')
    expect(world.store.isTrustedOpen).toBe(true)
    pressOnWindow('Escape')
    expect(world.store.isTrustedOpen).toBe(false)
  })

  it('leaves Escape to a row being edited, then closes on the next one', async () => {
    const [dialog, world] = await openDialog()
    dialog.find('li.key button.label').click()
    await nextTick()
    pressOnWindow('Escape')
    expect(world.store.isTrustedOpen).toBe(true)
    const field = dialog.find('input.inline-edit', HTMLInputElement)
    field.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }))
    await nextTick()
    expect(dialog.findAll('input.inline-edit')).toEqual([])
    pressOnWindow('Escape')
    expect(world.store.isTrustedOpen).toBe(false)
  })

  it('stops listening once it is gone', async () => {
    const [dialog, world] = await openDialog()
    dialog.unmount()
    pressOnWindow('Escape')
    expect(world.store.isTrustedOpen).toBe(true)
  })
})
