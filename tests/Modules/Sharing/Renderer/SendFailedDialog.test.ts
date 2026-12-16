import { describe, expect, it } from 'vitest'
import type { SendFailure } from '../../../../src/Modules/Sharing/Renderer/SharingStore'
import SendFailedDialog from '../../../../src/Modules/Sharing/Renderer/SendFailedDialog.vue'
import { type Mounted, type PropsOf, mountComponent } from '../../../Shared/Ui/mountComponent'
import { type SealingWorld, openSealingWorld } from './sealingWorld'

type Shown = Mounted<PropsOf<typeof SendFailedDialog>>

const MISSED: SendFailure = {
  names: ['Ben'],
  fingerprints: ['fp-ben'],
  isSnippet: false,
  draft: null,
  entryId: 'entry-1'
}

function openFailed(isSnippet: boolean): { world: SealingWorld; mounted: Shown } {
  const world = openSealingWorld()
  world.store.sendFailure = { ...MISSED, isSnippet }
  const mounted = mountComponent(SendFailedDialog, { store: world.store }, { pinia: world.pinia })
  return { world, mounted }
}

const buttonNamed = (mounted: Shown, name: string): HTMLButtonElement | undefined =>
  [...mounted.root.querySelectorAll('button')].find((button) => button.textContent.trim() === name)

describe('SendFailedDialog', () => {
  it('says the send did not go through, under its title', () => {
    const { mounted } = openFailed(false)
    expect(mounted.find('.dialog').getAttribute('aria-label')).toBe('Couldn’t send')
    expect(mounted.find('.dialog-note').textContent).toBe(
      'They’re not on your network any more. Create a file or email it instead.'
    )
  })

  it('makes a file for the people missed instead', async () => {
    const { world, mounted } = openFailed(false)
    buttonNamed(mounted, 'Create file…')?.click()
    await mounted.settle()
    expect(world.main.asked).toEqual([['seal', 'entry-1', ['fp-ben']]])
    expect(world.store.sendFailure).toBeNull()
  })

  it('offers no file for a snippet, which goes no other way', () => {
    const { mounted } = openFailed(true)
    expect(buttonNamed(mounted, 'Create file…')).toBeUndefined()
  })

  it('lets the failure go from Close and from the header', async () => {
    const { world, mounted } = openFailed(true)
    buttonNamed(mounted, 'Close')?.click()
    expect(world.store.sendFailure).toBeNull()
    world.store.sendFailure = MISSED
    await mounted.settle()
    mounted.find('button.dialog-close').click()
    expect(world.store.sendFailure).toBeNull()
    expect(world.main.asked).toEqual([])
  })
})
