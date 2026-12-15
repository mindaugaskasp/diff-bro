import { describe, expect, it } from 'vitest'
import RemoveTrustedKeyDialog from '../../../../src/Modules/Sharing/Renderer/RemoveTrustedKeyDialog.vue'
import { t } from '../../../../src/Shared/Ui/Locale/t'
import { type Mounted, type PropsOf, mountComponent } from '../../../Shared/Ui/mountComponent'
import { type KeyWorld, openKeyWorld } from './keyWorld'

type Dialog = Mounted<PropsOf<typeof RemoveTrustedKeyDialog>>
type Sealed = readonly { id: string; name: string; at: number }[]

const ANA = { fingerprint: 'fp-ana', label: 'Ana', email: null }
const SENT: Sealed = [
  { id: 'd1', name: 'api.diff', at: 1000 },
  { id: 'd1', name: 'api.diff', at: 2000 }
]

const agoOf = (time: number): string => `${String(time / 1000)}s ago`

function openDialog(sent: Sealed = []): [Dialog, KeyWorld] {
  const world = openKeyWorld()
  world.main.trusted = [ANA]
  world.store.askRemoval(ANA)
  const props = { store: world.store, sent, ago: agoOf }
  return [mountComponent(RemoveTrustedKeyDialog, props, { pinia: world.pinia }), world]
}

const button = (dialog: Dialog, label: string): HTMLElement | undefined =>
  dialog.findAll('button').find((found) => found.textContent.trim() === label)

describe('RemoveTrustedKeyDialog', () => {
  it('names the key it lets go, and offers no way out but its two buttons', () => {
    const [dialog] = openDialog()
    expect(dialog.find('.dialog-body .dialog-note strong').textContent).toBe('“Ana”')
    expect(dialog.find('.dialog-body .dialog-note code').textContent).toBe('.diffbrokey')
    expect(dialog.findAll('.dialog-close')).toEqual([])
    expect(dialog.findAll('.sent')).toEqual([])
  })

  it('lists what was already sealed for the key, and when', () => {
    const [dialog] = openDialog(SENT)
    expect(dialog.find('.sent .dialog-note').textContent.trim()).toBe(
      t('share.removeTrustedKeyDialog.alreadySealed', 2)
    )
    const rows = dialog.findAll('.sent-list li').map((row) => row.textContent)
    expect(rows).toEqual(['api.diff1s ago', 'api.diff2s ago'])
  })

  it('stops trusting the key on Remove', async () => {
    const [dialog, world] = openDialog()
    button(dialog, t('common.remove'))?.click()
    await dialog.settle()
    expect(world.main.asked).toEqual([['remove', 'fp-ana']])
    expect(world.store.pendingRemoval).toBeNull()
  })

  it('keeps the key on Cancel', () => {
    const [dialog, world] = openDialog()
    button(dialog, t('common.cancel'))?.click()
    expect(world.main.asked).toEqual([])
    expect(world.store.pendingRemoval).toBeNull()
  })

  it('keeps the key on Escape', () => {
    const [, world] = openDialog()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(world.main.asked).toEqual([])
    expect(world.store.pendingRemoval).toBeNull()
  })

  it('shows an empty name once nothing is pending', async () => {
    const [dialog, world] = openDialog()
    world.store.cancelRemoval()
    await dialog.settle()
    expect(dialog.find('.dialog-body .dialog-note strong').textContent).toBe('“”')
  })
})
