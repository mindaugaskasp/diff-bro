import { describe, expect, it } from 'vitest'
import { identiconCells } from '../../../../src/Modules/Sharing/Domain/PublicKey/identiconCells'
import KeysPanel from '../../../../src/Modules/Sharing/Renderer/KeysPanel.vue'
import { t } from '../../../../src/Shared/Ui/Locale/t'
import { type Mounted, type PropsOf, mountComponent } from '../../../Shared/Ui/mountComponent'
import { ANA_OFFER, type KeyMain, type KeyWorld, openKeyWorld } from './keyWorld'

type Panel = Mounted<PropsOf<typeof KeysPanel>>

const ANA = { fingerprint: 'fp-ana', label: 'Ana', email: null }
const BEN = { fingerprint: 'fp-ben', label: 'Ben', email: null }

async function openPanel(changes: Partial<KeyMain> = {}): Promise<[Panel, KeyWorld]> {
  const world = openKeyWorld({ ownFingerprint: 'a1b2c3d4', ...changes })
  const panel = mountComponent(KeysPanel, { store: world.store }, { pinia: world.pinia })
  await panel.settle()
  return [panel, world]
}

const WITH_KEYS = { trusted: [ANA, BEN] }

const button = (scope: HTMLElement, label: string): HTMLElement => {
  const found = [...scope.querySelectorAll('button')].find(
    (shown) => shown.textContent.trim() === label
  )
  if (!found) throw new Error(`no ${label} button`)
  return found
}

describe('KeysPanel, this machine’s key', () => {
  it('shows the key’s fingerprint and its pattern', async () => {
    const [panel] = await openPanel()
    expect(panel.find('.key-fp').textContent).toBe('a1b2 c3d4')
    const lit = [...panel.find('.key-mark').children].map((cell) => cell.classList.contains('on'))
    expect(lit).toEqual(identiconCells('a1b2c3d4'))
  })

  it.each([
    ['keysPanel.email', 'mail', 'shareNotices.keyEmailOpened'],
    ['common.copy', 'copy', 'shareNotices.keyCopied'],
    ['keysPanel.export', 'export', 'shareNotices.keySaved']
  ])('hands the key out under its name: %s', async (label, channel, notice) => {
    const [panel, world] = await openPanel()
    button(panel.find('.key-card'), t(label)).click()
    await panel.settle()
    expect(world.main.asked).toEqual([[channel, 'Ana laptop']])
    expect(world.notices).toEqual([t(notice)])
  })

  it('names a key with no usable name first, in its own dialog', async () => {
    const [panel, world] = await openPanel({ ownLabel: '' })
    button(panel.find('.key-card'), t('common.copy')).click()
    await panel.settle()
    expect(world.store.isKeyDialogOpen).toBe(true)
    expect(world.main.asked).toEqual([])
  })
})

describe('KeysPanel, before any key is trusted', () => {
  it('walks through the first swap', async () => {
    const [panel] = await openPanel()
    expect(panel.findAll('.trusted')).toEqual([])
    const steps = panel.findAll('.first-swap .steps li').map((step) => step.textContent)
    expect(steps).toEqual([`1${t('keysPanel.stepSend')}`, `2${t('keysPanel.stepAdd')}`])
  })

  it('sends this machine’s key from the first step', async () => {
    const [panel, world] = await openPanel()
    button(panel.find('.first-swap'), t('keysPanel.sendMyKey')).click()
    await panel.settle()
    expect(world.main.asked).toEqual([['mail', 'Ana laptop']])
  })

  it('adds their key from the clipboard, then from a file', async () => {
    const [panel, world] = await openPanel({ picked: ANA_OFFER })
    button(panel.find('.first-swap'), t('keysPanel.addTheirKey')).click()
    await panel.settle()
    expect(world.main.asked).toEqual([['peek'], ['pick']])
    expect(world.store.pendingKey?.fingerprint).toBe('fp-ana')
  })

  it('says when the clipboard holds no key', async () => {
    const [panel, world] = await openPanel()
    button(panel.find('.first-swap'), t('keysPanel.addFromClipboard')).click()
    await panel.settle()
    expect(world.notices).toEqual([t('shareNotices.noKeyOnClipboard')])
  })
})

describe('KeysPanel, with trusted keys', () => {
  it('counts and lists them, filtered by the sidebar search', async () => {
    const [panel] = await openPanel(WITH_KEYS)
    expect(panel.findAll('.first-swap')).toEqual([])
    expect(panel.find('.trusted h3').textContent.trim()).toBe('Trusted 2')
    expect(panel.find('.trusted h3 .count-chip').textContent).toBe('2')
    await panel.setProps({ search: 'ben' })
    expect(panel.findAll('li.key .fp').map((print) => print.textContent)).toEqual(['fp-b en'])
  })

  it('asks for the sidebar search to be cleared when it matched no key', async () => {
    const [panel] = await openPanel(WITH_KEYS)
    await panel.setProps({ search: 'nobody' })
    panel.find('.no-matches button').click()
    expect(panel.emissions('clearSearch')).toEqual([[]])
  })

  it('adds another key, from a file or the clipboard', async () => {
    const [panel, world] = await openPanel(WITH_KEYS)
    button(panel.find('.trusted-head'), t('keysPanel.add')).click()
    await panel.settle()
    world.main.clipboard = ANA_OFFER
    panel.find(`.trusted-head [aria-label="${t('keysPanel.addFromClipboardLabel')}"]`).click()
    await panel.settle()
    expect(world.main.asked).toEqual([['peek'], ['pick'], ['peek']])
    expect(world.store.pendingKey?.source).toBe('clipboard')
  })
})
