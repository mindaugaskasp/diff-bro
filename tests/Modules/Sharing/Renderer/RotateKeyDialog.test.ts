import { describe, expect, it } from 'vitest'
import RotateKeyDialog from '../../../../src/Modules/Sharing/Renderer/RotateKeyDialog.vue'
import { t } from '../../../../src/Shared/Ui/Locale/t'
import { type Mounted, type PropsOf, mountComponent } from '../../../Shared/Ui/mountComponent'
import { type KeyWorld, openKeyWorld } from './keyWorld'

type Dialog = Mounted<PropsOf<typeof RotateKeyDialog>>

async function openDialog(retired = 0): Promise<[Dialog, KeyWorld]> {
  const world = openKeyWorld()
  world.main.retired = retired
  world.store.openRotate()
  const dialog = mountComponent(RotateKeyDialog, { store: world.store }, { pinia: world.pinia })
  await dialog.settle()
  return [dialog, world]
}

const button = (dialog: Dialog, label: string): HTMLButtonElement => {
  const found = dialog.findAll('button').find((shown) => shown.textContent.trim() === label)
  if (!(found instanceof HTMLButtonElement)) throw new Error(`no ${label} button`)
  return found
}

const replaceButton = (dialog: Dialog): HTMLButtonElement =>
  button(dialog, t('share.rotateKeyDialog.replaceMyKey'))

const destroyButton = (dialog: Dialog): HTMLButtonElement =>
  dialog.find('.retired button', HTMLButtonElement)

const notes = (dialog: Dialog): string[] =>
  dialog.findAll('.dialog-body > .dialog-note').map((note) => note.textContent.trim())

function confirmDestroy(dialog: Dialog): void {
  const box = dialog.find('.retired input[type="checkbox"]', HTMLInputElement)
  box.checked = true
  box.dispatchEvent(new Event('change'))
}

describe('RotateKeyDialog, before the key is replaced', () => {
  it('says the old key is kept to read with, never to send, and what it cannot undo', async () => {
    const [dialog] = await openDialog()
    expect(notes(dialog)).toEqual([
      t('share.rotateKeyDialog.aNewKeyTakesOver'),
      t('share.rotateKeyDialog.alreadyShared', {
        shared: t('share.rotateKeyDialog.alreadySharedEm'),
        their: t('share.rotateKeyDialog.their')
      }),
      t('share.rotateKeyDialog.doThisIfYourMachine')
    ])
    expect(dialog.findAll('.retired')).toEqual([])
    expect(button(dialog, t('common.cancel')).disabled).toBe(false)
  })

  it.each([
    ['Cancel', '.dialog-actions .btn-ghost'],
    ['the header X', '.dialog-close']
  ])('closes from %s without touching the key', async (_way, selector) => {
    const [dialog, world] = await openDialog()
    dialog.find(selector).click()
    expect(world.store.isRotateOpen).toBe(false)
    expect(world.main.asked).toEqual([])
  })
})

describe('RotateKeyDialog, replacing the key', () => {
  it('waits on main, then shows the new fingerprint and keeps the old key for reading', async () => {
    const [dialog, world] = await openDialog()
    const release = world.hold()
    replaceButton(dialog).click()
    await dialog.settle()
    expect(replaceButton(dialog).disabled).toBe(true)
    release()
    await dialog.settle()
    expect(dialog.find('.dialog-note strong.fp').textContent).toBe('fp-n ext')
    expect(dialog.find('.retired .dialog-note').textContent).toBe(
      t('share.rotateKeyDialog.retiredKept', 1)
    )
    expect(world.main.asked).toEqual([['rotate']])
    expect(world.main.retired).toBe(1)
  })

  it('never destroys the retired key without its own confirmation', async () => {
    const [dialog, world] = await openDialog()
    replaceButton(dialog).click()
    await dialog.settle()
    expect(destroyButton(dialog).disabled).toBe(true)
    destroyButton(dialog).click()
    await dialog.settle()
    expect(world.main.asked).toEqual([['rotate']])
  })

  it('offers Done instead of a second replace, and closes on it', async () => {
    const [dialog, world] = await openDialog()
    replaceButton(dialog).click()
    await dialog.settle()
    expect(dialog.findAll('.dialog-actions button')).toHaveLength(1)
    button(dialog, t('common.done')).click()
    expect(world.store.isRotateOpen).toBe(false)
  })

  it('stays as it was when main could not replace the key', async () => {
    const [dialog, world] = await openDialog()
    world.main.rotatedTo = null
    replaceButton(dialog).click()
    await dialog.settle()
    expect(dialog.findAll('strong.fp')).toEqual([])
    expect(replaceButton(dialog).disabled).toBe(false)
    expect(dialog.findAll('.retired')).toEqual([])
  })
})

describe('RotateKeyDialog, the retired keys', () => {
  it('counts the keys kept for reading, and destroys them only once confirmed', async () => {
    const [dialog, world] = await openDialog(2)
    expect(dialog.find('.retired .dialog-note').textContent).toBe(
      t('share.rotateKeyDialog.retiredKept', 2)
    )
    expect(destroyButton(dialog).textContent.trim()).toBe(t('share.rotateKeyDialog.destroyOld', 2))
    confirmDestroy(dialog)
    await dialog.settle()
    const release = world.hold()
    destroyButton(dialog).click()
    await dialog.settle()
    expect(destroyButton(dialog).disabled).toBe(true)
    release()
    await dialog.settle()
    expect(world.main.asked).toEqual([['destroy']])
    expect(dialog.findAll('.retired')).toEqual([])
  })

  it('asks again for the next key retired after a destroy', async () => {
    const [dialog] = await openDialog(1)
    confirmDestroy(dialog)
    await dialog.settle()
    destroyButton(dialog).click()
    await dialog.settle()
    replaceButton(dialog).click()
    await dialog.settle()
    expect(dialog.find('.retired input', HTMLInputElement).checked).toBe(false)
    expect(destroyButton(dialog).disabled).toBe(true)
  })
})
