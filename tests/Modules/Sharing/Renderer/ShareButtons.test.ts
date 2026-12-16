import { describe, expect, it } from 'vitest'
import type { Recipient } from '../../../../src/Modules/Sharing/Renderer/Recipient'
import ShareButtons from '../../../../src/Modules/Sharing/Renderer/ShareButtons.vue'
import { type Mounted, type PropsOf, mountComponent } from '../../../Shared/Ui/mountComponent'
import { ANA, BEN, CARA, pickerOver } from './sealingWorld'

type Buttons = Mounted<PropsOf<typeof ShareButtons>>

interface ButtonShown {
  readonly name: string
  readonly isPrimary: boolean
  readonly isDisabled: boolean
}

interface Setting {
  readonly picks: readonly Recipient[]
  readonly isNetwork?: boolean
  readonly isSnippet?: boolean
  readonly isSending?: boolean
  readonly isEveryoneReachable?: boolean
}

function mountButtons({ picks, ...flags }: Setting): Buttons {
  return mountComponent(ShareButtons, { picker: pickerOver([ANA, BEN, CARA], picks), ...flags })
}

const shownOf = (mounted: Buttons): ButtonShown[] =>
  mounted.findAll('button').map((button) => ({
    name: button.textContent.trim(),
    isPrimary: button.classList.contains('btn-primary'),
    isDisabled: button.hasAttribute('disabled')
  }))

const press = (mounted: Buttons, name: string): void => {
  mounted
    .findAll('button')
    .find((button) => button.textContent.trim() === name)
    ?.click()
}

describe('ShareButtons, off the network', () => {
  it('ends on email when everyone picked has an address, after Cancel', () => {
    expect(shownOf(mountButtons({ picks: [ANA, CARA] }))).toEqual([
      { name: 'Cancel', isPrimary: false, isDisabled: false },
      { name: 'Create file…', isPrimary: false, isDisabled: false },
      { name: 'Email this diff', isPrimary: true, isDisabled: false }
    ])
  })

  it('ends on a file, and offers to add an address, when someone picked has none', () => {
    expect(shownOf(mountButtons({ picks: [ANA, BEN] }))).toEqual([
      { name: 'Cancel', isPrimary: false, isDisabled: false },
      { name: 'Add an address…', isPrimary: false, isDisabled: false },
      { name: 'Create file…', isPrimary: true, isDisabled: false }
    ])
  })

  it('holds the file back until someone is picked', () => {
    expect(shownOf(mountButtons({ picks: [] }))).toEqual([
      { name: 'Cancel', isPrimary: false, isDisabled: false },
      { name: 'Create file…', isPrimary: true, isDisabled: true }
    ])
  })

  it('asks for each act by its button', () => {
    const mounted = mountButtons({ picks: [ANA, BEN] })
    for (const name of ['Create file…', 'Add an address…', 'Cancel']) press(mounted, name)
    const emailing = mountButtons({ picks: [ANA] })
    press(emailing, 'Email this diff')
    expect([mounted.emissions('file'), mounted.emissions('address')]).toEqual([[[]], [[]]])
    expect([mounted.emissions('close'), emailing.emissions('email')]).toEqual([[[]], [[]]])
  })
})

describe('ShareButtons, on the network', () => {
  it('ends on Send now, and keeps email and a file for a diff', () => {
    expect(shownOf(mountButtons({ picks: [ANA, BEN], isNetwork: true }))).toEqual([
      { name: 'Cancel', isPrimary: false, isDisabled: false },
      { name: 'Email', isPrimary: false, isDisabled: true },
      { name: 'Create file…', isPrimary: false, isDisabled: false },
      { name: 'Send now', isPrimary: true, isDisabled: false }
    ])
  })

  it('makes a file the way out, after a held Send now, while someone picked is offline', () => {
    const offline = { picks: [ANA, BEN], isNetwork: true, isEveryoneReachable: false }
    expect(shownOf(mountButtons(offline))).toEqual([
      { name: 'Cancel', isPrimary: false, isDisabled: false },
      { name: 'Email', isPrimary: false, isDisabled: true },
      { name: 'Send now', isPrimary: false, isDisabled: true },
      { name: 'Create file…', isPrimary: true, isDisabled: false }
    ])
  })

  it('makes the file from that primary', () => {
    const mounted = mountButtons({ picks: [BEN], isNetwork: true, isEveryoneReachable: false })
    press(mounted, 'Create file…')
    expect(mounted.emissions('file')).toEqual([[]])
  })

  it('holds Send now for a snippet while someone picked is offline, still its one way', () => {
    const offline = { picks: [ANA], isNetwork: true, isSnippet: true, isEveryoneReachable: false }
    expect(shownOf(mountButtons(offline))).toEqual([
      { name: 'Cancel', isPrimary: false, isDisabled: false },
      { name: 'Send now', isPrimary: true, isDisabled: true }
    ])
  })

  it('offers only Send now for a snippet, and nothing until someone is picked', () => {
    expect(shownOf(mountButtons({ picks: [], isNetwork: true, isSnippet: true }))).toEqual([
      { name: 'Cancel', isPrimary: false, isDisabled: false },
      { name: 'Send now', isPrimary: true, isDisabled: true }
    ])
  })

  it('holds every way out while a send is under way', () => {
    expect(shownOf(mountButtons({ picks: [ANA], isNetwork: true, isSending: true }))).toEqual([
      { name: 'Cancel', isPrimary: false, isDisabled: false },
      { name: 'Email', isPrimary: false, isDisabled: true },
      { name: 'Create file…', isPrimary: false, isDisabled: true },
      { name: 'Sending…', isPrimary: true, isDisabled: true }
    ])
  })

  it('sends, emails or makes a file from its buttons', () => {
    const mounted = mountButtons({ picks: [ANA], isNetwork: true })
    for (const name of ['Send now', 'Email', 'Create file…']) press(mounted, name)
    expect(['send', 'email', 'file'].map((name) => mounted.emissions(name).length)).toEqual([
      1, 1, 1
    ])
  })
})
