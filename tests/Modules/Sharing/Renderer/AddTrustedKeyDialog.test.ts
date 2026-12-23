import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import AddTrustedKeyDialog from '../../../../src/Modules/Sharing/Renderer/AddTrustedKeyDialog.vue'
import type { PendingKey } from '../../../../src/Modules/Sharing/Renderer/SharingStore'
import { t } from '../../../../src/Shared/Ui/Locale/t'
import { type Mounted, type PropsOf, mountComponent } from '../../../Shared/Ui/mountComponent'
import { ANA_OFFER, type KeyMain, type KeyWorld, openKeyWorld } from './keyWorld'

type Dialog = Mounted<PropsOf<typeof AddTrustedKeyDialog>>

const OFFERED: PendingKey = {
  key: { format: 'diffbro-pub-1', sign: 'sign-ana', box: 'box-ana' },
  fingerprint: 'fp-ana',
  label: 'Ana',
  vouchedBy: null
}

async function openDialog(
  offered: Partial<PendingKey> = {},
  changes: Partial<KeyMain> = {}
): Promise<[Dialog, KeyWorld]> {
  const world = openKeyWorld(changes)
  world.store.pendingKey = { ...OFFERED, ...offered }
  const dialog = mountComponent(AddTrustedKeyDialog, { store: world.store }, { pinia: world.pinia })
  await dialog.settle()
  return [dialog, world]
}

const nameField = (dialog: Dialog): HTMLInputElement =>
  dialog.find('form input[type="text"]', HTMLInputElement)

const addButton = (dialog: Dialog): HTMLButtonElement =>
  dialog.find('button[type="submit"]', HTMLButtonElement)

const submit = (dialog: Dialog): void => {
  dialog.find('form').dispatchEvent(new Event('submit', { cancelable: true }))
}

async function rename(dialog: Dialog, label: string): Promise<void> {
  nameField(dialog).value = label
  nameField(dialog).dispatchEvent(new Event('input'))
  await nextTick()
}

describe('AddTrustedKeyDialog, the key offered', () => {
  it('shows its fingerprint and the name it came with, ready to add', async () => {
    const [dialog] = await openDialog()
    expect(dialog.find('.dialog-note code').textContent).toBe('fp-a na')
    expect(nameField(dialog).value).toBe('Ana')
    expect(dialog.findAll('.vouch, .clip-source')).toEqual([])
    expect(addButton(dialog).disabled).toBe(false)
    expect(addButton(dialog).textContent.trim()).toBe(t('addTrustedKeyDialog.add'))
  })

  it('says which trusted key vouched for it', async () => {
    const [dialog] = await openDialog({ vouchedBy: 'Ana old' })
    expect(dialog.find('.vouch strong').textContent).toBe('Ana old')
  })

  it('says it came off the clipboard, and offers a file instead', async () => {
    const [dialog, world] = await openDialog({ source: 'clipboard' }, { picked: ANA_OFFER })
    expect(dialog.find('.clip-source').textContent).toContain(
      t('share.addTrustedKeyDialog.fromYourClipboard')
    )
    dialog.find('.clip-source button').click()
    expect(world.store.pendingKey).toBeNull()
    await dialog.settle()
    expect(world.main.asked).toEqual([['pick']])
    expect(world.store.pendingKey?.source).toBeUndefined()
  })
})

describe('AddTrustedKeyDialog, the name', () => {
  it('offers a name another key wears under one that is free, and says so', async () => {
    const [dialog] = await openDialog(
      {},
      {
        trusted: [{ fingerprint: 'fp-other', label: 'Ana', email: null }]
      }
    )
    expect(nameField(dialog).value).toBe('Ana (2)')
    const notes = dialog.findAll('form > p.dialog-note').map((note) => note.textContent.trim())
    expect(notes).toContain(t('keyName.renamedOnImport', { name: 'Ana', suggested: 'Ana (2)' }))
  })

  it('keeps the name it came with when the same key is already trusted under it', async () => {
    const [dialog] = await openDialog(
      {},
      {
        trusted: [{ fingerprint: 'fp-ana', label: 'Ana', email: null }]
      }
    )
    expect(nameField(dialog).value).toBe('Ana')
  })

  it('has nothing to add once no key is offered', async () => {
    const world = openKeyWorld()
    const dialog = mountComponent(
      AddTrustedKeyDialog,
      { store: world.store },
      { pinia: world.pinia }
    )
    await dialog.settle()
    expect(nameField(dialog).value).toBe('')
    expect(dialog.find('.dialog-note code').textContent).toBe('')
    expect(addButton(dialog).disabled).toBe(true)
  })

  it('asks for a name when the key came with none', async () => {
    const [dialog] = await openDialog({ label: '' })
    expect(nameField(dialog).value).toBe('')
    expect(addButton(dialog).disabled).toBe(true)
    expect(dialog.find('[role="alert"]').textContent).toBe(t('keyName.empty'))
    expect(nameField(dialog).getAttribute('aria-invalid')).toBe('true')
    const hintId = nameField(dialog).getAttribute('aria-describedby') ?? ''
    expect(document.getElementById(hintId)?.textContent).toContain(t('keyName.empty'))
    await rename(dialog, 'Ana')
    expect(nameField(dialog).getAttribute('aria-invalid')).toBe('false')
  })

  it('will not add under a name another key wears', async () => {
    const [dialog] = await openDialog(
      {},
      {
        trusted: [{ fingerprint: 'fp-ben', label: 'Ben', email: null }]
      }
    )
    await rename(dialog, 'ben')
    expect(addButton(dialog).disabled).toBe(true)
    expect(dialog.find('[role="alert"]').textContent).toBe(t('keyName.taken', { name: 'Ben' }))
  })
})

describe('AddTrustedKeyDialog, adding', () => {
  it('trusts the key under the name typed, once, saying so while main works', async () => {
    const [dialog, world] = await openDialog()
    await rename(dialog, 'Ana K')
    const release = world.hold()
    submit(dialog)
    submit(dialog)
    await nextTick()
    expect(addButton(dialog).textContent.trim()).toBe(t('addTrustedKeyDialog.adding'))
    expect(addButton(dialog).disabled).toBe(true)
    release()
    await dialog.settle()
    expect(world.main.asked).toEqual([['trust', 'Ana K']])
    expect(world.notices).toEqual([
      t('shareNotices.nowTrusting', { label: 'Ana K', fingerprint: 'fp-a na' })
    ])
    expect(world.store.pendingKey).toBeNull()
  })

  it.each(['.dialog-actions .btn-ghost', '.dialog-close'])(
    'drops the key from %s',
    async (selector) => {
      const [dialog, world] = await openDialog()
      dialog.find(selector).click()
      expect(world.store.pendingKey).toBeNull()
      expect(world.main.asked).toEqual([])
    }
  )
})
