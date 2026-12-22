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

const reasonIn = (mounted: Buttons): string => mounted.find('.share-reason').textContent.trim()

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
      { name: 'Email', isPrimary: false, isDisabled: false },
      { name: 'Create file…', isPrimary: false, isDisabled: false },
      { name: 'Send now', isPrimary: true, isDisabled: false }
    ])
  })

  it('makes a file the way out, after a held Send now, while someone picked is offline', () => {
    const offline = { picks: [ANA, BEN], isNetwork: true, isEveryoneReachable: false }
    expect(shownOf(mountButtons(offline))).toEqual([
      { name: 'Cancel', isPrimary: false, isDisabled: false },
      { name: 'Email', isPrimary: false, isDisabled: false },
      { name: 'Send now', isPrimary: false, isDisabled: false },
      { name: 'Create file…', isPrimary: true, isDisabled: false }
    ])
  })

  it('makes the file from that primary', () => {
    const mounted = mountButtons({ picks: [BEN], isNetwork: true, isEveryoneReachable: false })
    press(mounted, 'Create file…')
    expect(mounted.emissions('file')).toEqual([[]])
  })

  it('says why Send now cannot go while someone picked is offline, and sends nothing', async () => {
    const offline = { picks: [ANA], isNetwork: true, isSnippet: true, isEveryoneReachable: false }
    const mounted = mountButtons(offline)
    expect(reasonIn(mounted)).toBe('')
    press(mounted, 'Send now')
    await mounted.settle()
    expect(reasonIn(mounted)).toBe('One of recipients is offline')
    expect(mounted.emissions('send')).toEqual([])
  })

  it('says why Email cannot go while someone picked has no address, until they all have one', async () => {
    const mounted = mountButtons({ picks: [ANA, BEN], isNetwork: true })
    press(mounted, 'Email')
    await mounted.settle()
    expect(reasonIn(mounted)).toBe('One of recipients has no email address')
    expect(mounted.emissions('email')).toEqual([])
    await mounted.setProps({ picker: pickerOver([ANA, BEN, CARA], [ANA]) })
    expect(reasonIn(mounted)).toBe('')
  })

  it('draws every button at the one height, with room kept for the reason', () => {
    const mounted = mountButtons({ picks: [ANA, BEN], isNetwork: true, isEveryoneReachable: false })
    expect(mounted.findAll('button.btn-sm')).toEqual([])
    expect(mounted.findAll('.share-reason')).toHaveLength(1)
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
