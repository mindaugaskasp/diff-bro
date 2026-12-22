import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import ShareKeyDialog from '../../../../src/Modules/Sharing/Renderer/ShareKeyDialog.vue'
import { t } from '../../../../src/Shared/Ui/Locale/t'
import { type Mounted, type PropsOf, mountComponent } from '../../../Shared/Ui/mountComponent'
import { type KeyMain, type KeyWorld, openKeyWorld } from './keyWorld'

type Dialog = Mounted<PropsOf<typeof ShareKeyDialog>>

async function openDialog(changes: Partial<KeyMain> = {}): Promise<[Dialog, KeyWorld]> {
  const world = openKeyWorld(changes)
  world.store.openKeyDialog()
  const dialog = mountComponent(ShareKeyDialog, { store: world.store }, { pinia: world.pinia })
  await dialog.settle()
  return [dialog, world]
}

const nameField = (dialog: Dialog): HTMLInputElement =>
  dialog.find('.dialog-body input[type="text"]', HTMLInputElement)

const button = (dialog: Dialog, label: string): HTMLButtonElement => {
  const found = dialog.findAll('button').find((shown) => shown.textContent.trim() === label)
  if (!(found instanceof HTMLButtonElement)) throw new Error(`no ${label} button`)
  return found
}

const handouts = (dialog: Dialog): HTMLButtonElement[] =>
  ['keysPanel.export', 'common.copy', 'keysPanel.email'].map((key) => button(dialog, t(key)))

async function rename(dialog: Dialog, label: string): Promise<void> {
  nameField(dialog).value = label
  nameField(dialog).dispatchEvent(new Event('input'))
  await nextTick()
}

describe('ShareKeyDialog', () => {
  it('fills in the name this key goes by, selected to retype, with its fingerprint', async () => {
    const [dialog] = await openDialog()
    const field = nameField(dialog)
    expect(field.value).toBe('Ana laptop')
    expect(document.activeElement).toBe(field)
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, 10])
    expect(dialog.find('p.fp code').textContent).toBe('fp-o wn')
    expect(dialog.find('.key-name-hint .count').textContent).toBe(
      t('keyName.counter', { n: 10, max: 40 })
    )
  })

  it('shows no fingerprint line before this machine has a key', async () => {
    const [dialog] = await openDialog({ ownFingerprint: null })
    expect(dialog.findAll('p.fp')).toEqual([])
  })

  it('says in passing that a name typed and deleted is missing, with every hand-out live', async () => {
    const [dialog] = await openDialog()
    await rename(dialog, '  ')
    expect(handouts(dialog).map((shown) => shown.disabled)).toEqual([false, false, false])
    expect(dialog.find('[role="alert"]').textContent).toBe(t('keyName.empty'))
    expect(dialog.find('[role="alert"]').classList.contains('invalid')).toBe(false)
  })

  it('opens without a name with every hand-out live and nothing said', async () => {
    const [dialog] = await openDialog({ ownLabel: '' })
    expect(handouts(dialog).map((shown) => shown.disabled)).toEqual([false, false, false])
    expect(dialog.findAll('[role="alert"]')).toEqual([])
    nameField(dialog).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    await nextTick()
    expect(dialog.find('[role="alert"]').textContent).toBe(t('keyName.empty'))
  })

  it.each([['keysPanel.email'], ['common.copy'], ['keysPanel.export']])(
    'answers a press with no name as an error on the field, and hands nothing out: %s',
    async (label) => {
      const [dialog, world] = await openDialog({ ownLabel: '' })
      button(dialog, t(label)).focus()
      button(dialog, t(label)).click()
      await dialog.settle()
      expect(world.main.asked).toEqual([])
      expect(world.store.isKeyDialogOpen).toBe(true)
      expect(dialog.find('[role="alert"]').textContent).toBe(t('keyName.empty'))
      expect(dialog.find('[role="alert"]').classList.contains('invalid')).toBe(true)
      expect(nameField(dialog).classList.contains('invalid')).toBe(true)
      expect(nameField(dialog).getAttribute('aria-invalid')).toBe('true')
      const hintId = nameField(dialog).getAttribute('aria-describedby') ?? ''
      expect(document.getElementById(hintId)?.textContent).toContain(t('keyName.empty'))
      expect(document.activeElement).toBe(nameField(dialog))
    }
  )

  it('drops the error as soon as the name is typed into', async () => {
    const [dialog, world] = await openDialog({ ownLabel: 'x'.repeat(45) })
    button(dialog, t('common.copy')).click()
    await dialog.settle()
    expect(world.main.asked).toEqual([])
    expect(dialog.find('[role="alert"]').classList.contains('invalid')).toBe(true)
    await rename(dialog, 'x'.repeat(41))
    expect(dialog.find('[role="alert"]').classList.contains('invalid')).toBe(false)
    expect(nameField(dialog).classList.contains('invalid')).toBe(false)
    expect(nameField(dialog).getAttribute('aria-invalid')).toBe('false')
  })

  it('says straight away when the name it opened with is too long', async () => {
    const [dialog] = await openDialog({ ownLabel: 'x'.repeat(45) })
    expect(dialog.find('[role="alert"]').textContent).toBe(t('keyName.tooLong', { max: 40 }))
  })

  it('carries one field, named Name, and no paragraph of instructions', async () => {
    const [dialog] = await openDialog()
    expect(dialog.find('.dialog-body label').textContent.trim()).toBe('Name')
    expect(dialog.findAll('.dialog-note')).toEqual([])
  })

  it('says when one of the contacts goes by the same name', async () => {
    const [dialog] = await openDialog({
      trusted: [{ fingerprint: 'fp-ben', label: 'Ben', email: null }]
    })
    expect(dialog.findAll('p.hint')).toEqual([])
    await rename(dialog, 'Ben')
    expect(dialog.find('p.hint').textContent).toBe(t('keyName.alsoAContact', { name: 'Ben' }))
    expect(handouts(dialog).every((shown) => !shown.disabled)).toBe(true)
  })

  it.each([
    ['keysPanel.export', 'export', 'shareNotices.keySaved'],
    ['common.copy', 'copy', 'shareNotices.keyCopied'],
    ['keysPanel.email', 'mail', 'shareNotices.keyEmailOpened']
  ])('hands the key out under the name typed: %s', async (label, channel, notice) => {
    const [dialog, world] = await openDialog()
    await rename(dialog, 'Ana desk')
    button(dialog, t(label)).click()
    await dialog.settle()
    expect(world.main.asked).toEqual([[channel, 'Ana desk']])
    expect(world.notices).toEqual([t(notice)])
    expect(world.store.isKeyDialogOpen).toBe(false)
  })
})

describe('ShareKeyDialog, while main is at work', () => {
  it('blocks the hand-outs until main answers, and hands out once', async () => {
    const [dialog, world] = await openDialog()
    const release = world.hold()
    const [save] = handouts(dialog)
    save?.click()
    save?.click()
    await dialog.settle()
    expect(handouts(dialog).map((shown) => shown.disabled)).toEqual([true, true, true])
    release()
    await dialog.settle()
    expect(world.main.asked).toEqual([['export', 'Ana laptop']])
  })

  it('stays open to fix a name main refused, and can be tried again', async () => {
    const [dialog, world] = await openDialog({ handoutRefusal: 'name-taken' })
    button(dialog, t('common.copy')).click()
    await dialog.settle()
    expect(world.notices).toEqual([t('shareNotices.keyNameTaken')])
    expect(world.store.isKeyDialogOpen).toBe(true)
    expect(handouts(dialog).every((shown) => !shown.disabled)).toBe(true)
  })

  it('closes from Cancel, the first and dismissive button of its row', async () => {
    const [dialog, world] = await openDialog()
    const cancel = dialog.find('.dialog-actions button', HTMLButtonElement)
    expect([cancel.textContent.trim(), cancel.classList.contains('btn-ghost')]).toEqual([
      'Cancel',
      true
    ])
    cancel.click()
    expect(world.store.isKeyDialogOpen).toBe(false)
    expect(world.main.asked).toEqual([])
  })

  it('closes from its ×, and keeps the panel’s order with the one primary last', async () => {
    const [dialog, world] = await openDialog()
    expect(
      dialog.findAll('.dialog-actions button').map((shown) => shown.textContent.trim())
    ).toEqual(['Cancel', 'Email', 'Copy', 'Export…'])
    const primaries = dialog.findAll('.dialog-actions .btn-primary')
    expect(primaries.map((shown) => shown.textContent.trim())).toEqual(['Export…'])
    dialog.find('.dialog-close').click()
    expect(world.store.isKeyDialogOpen).toBe(false)
    expect(world.main.asked).toEqual([])
  })
})
