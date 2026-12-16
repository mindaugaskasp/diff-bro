import { describe, expect, it } from 'vitest'
import type { NearbyPeer } from '../../../../src/Modules/Sharing/Renderer/Nearby'
import type { Recipient } from '../../../../src/Modules/Sharing/Renderer/Recipient'
import ShareDiffDialog from '../../../../src/Modules/Sharing/Renderer/ShareDiffDialog.vue'
import { type Mounted, type PropsOf, mountComponent } from '../../../Shared/Ui/mountComponent'
import {
  ANA,
  BEN,
  CARA,
  type FakeNearby,
  type SealingWorld,
  fakeNearby,
  openSealingWorld
} from './sealingWorld'

type Shown = Mounted<PropsOf<typeof ShareDiffDialog>>

interface Opened {
  readonly world: SealingWorld
  readonly nearby: FakeNearby
  readonly mounted: Shown
}

const DOV: NearbyPeer = { fp: 'fp-dov', name: 'Dov', version: 1 }
const ELA: NearbyPeer = { fp: 'fp-ela', name: 'Ela', version: 2 }

const isUpdateNeeded = (peer: NearbyPeer): boolean => peer.version === 1

const online = ({ nearby }: Opened): void => {
  Object.assign(nearby, { isEnabled: true, online: ['fp-ana'] })
}

async function openDialog(
  trusted: Recipient[],
  arrange?: (opened: Opened) => void
): Promise<Opened> {
  const world = openSealingWorld(trusted)
  world.store.shareEntry('entry-1')
  const nearby = fakeNearby()
  const props = { store: world.store, nearby, isUpdateNeeded }
  const opened = { world, nearby, mounted: mountComponent(ShareDiffDialog, props) }
  arrange?.(opened)
  await opened.mounted.settle()
  return opened
}

const buttonNamed = (name: string): HTMLElement | undefined =>
  [...document.body.querySelectorAll('button')].find((button) => button.textContent.trim() === name)

async function click(mounted: Shown, name: string): Promise<void> {
  buttonNamed(name)?.click()
  await mounted.settle()
}

async function pick(mounted: Shown, label: string): Promise<void> {
  const row = mounted.findAll('.recipient').find((found) => found.textContent.includes(label))
  row?.querySelector('input')?.dispatchEvent(new Event('change'))
  await mounted.settle()
}

async function escape(mounted: Shown, target: EventTarget = window): Promise<void> {
  target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  await mounted.settle()
}

const titleOf = (mounted: Shown): string | null =>
  mounted.find('.dialog').getAttribute('aria-label')

describe('ShareDiffDialog, before any key is trusted', () => {
  it('walks through the setup with this machine’s fingerprint', async () => {
    const { mounted } = await openDialog([])
    expect(titleOf(mounted)).toBe('Share diff — one-time setup')
    expect(mounted.findAll('code').map((code) => code.textContent)).toEqual([
      'fp-o wn',
      '.diffbrokey'
    ])
    expect(mounted.find('.dialog-note').textContent).toBe(
      'Shared diffs are sealed for one recipient, using your public key (fp-o wn).'
    )
  })

  it('opens the key dialog, and reads a key from the clipboard or a file', async () => {
    const { world, mounted } = await openDialog([])
    await click(mounted, 'Share my key…')
    expect(world.store.isKeyDialogOpen).toBe(true)
    mounted.find('[aria-label="Add their key from clipboard"]').click()
    await mounted.settle()
    await click(mounted, 'Add their key…')
    expect(world.main.asked).toEqual([['peek'], ['peek'], ['pick']])
  })

  it('lets the diff go from Cancel, and from Escape as any dialog does', async () => {
    const { world, mounted } = await openDialog([])
    expect(buttonNamed('Cancel')?.className).toBe('btn')
    await click(mounted, 'Cancel')
    expect(world.store.entryId).toBeNull()
    world.store.shareEntry('entry-2')
    await escape(mounted)
    expect(world.store.entryId).toBeNull()
  })
})

describe('ShareDiffDialog, picking', () => {
  it('titles itself by what is shared, and notes the file’s expiry', async () => {
    const { world, mounted } = await openDialog([ANA, BEN])
    expect(titleOf(mounted)).toBe('Share diff')
    expect(mounted.find('.dialog-note').textContent).toContain(
      'It expires at the same moment as your local copy.'
    )
    world.store.shareSnippet({ id: 'snippet-1' })
    await mounted.settle()
    expect(titleOf(mounted)).toBe('Share snippet')
  })

  it('counts the people picked in the note, and asks for one while none is', async () => {
    const { mounted } = await openDialog([ANA, BEN])
    const note = (): string => mounted.find('.dialog-note').textContent
    expect(note()).toContain('Pick who can open it.')
    await pick(mounted, 'Ana')
    expect(note()).toContain('only the chosen recipient can open it')
    await pick(mounted, 'Ben')
    expect(note()).toContain('One file only these 2 can open')
  })

  it('picks the only key there is', async () => {
    const { mounted } = await openDialog([BEN])
    expect(mounted.findAll('.chip-name').map((chip) => chip.textContent)).toEqual(['Ben'])
  })

  it('submits nothing until someone is picked', async () => {
    const { world, mounted } = await openDialog([ANA, BEN])
    mounted.find('form').dispatchEvent(new Event('submit'))
    await mounted.settle()
    expect(world.main.asked).toEqual([])
  })

  it('makes a file when someone picked has no address, and mails it when all have one', async () => {
    const { world, mounted } = await openDialog([ANA, BEN])
    await pick(mounted, 'Ben')
    mounted.find('form').dispatchEvent(new Event('submit'))
    await mounted.settle()
    world.store.shareEntry('entry-1')
    await pick(mounted, 'Ben')
    await pick(mounted, 'Ana')
    mounted
      .find('input[type="search"]')
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    await mounted.settle()
    expect(world.main.asked).toEqual([
      ['seal', 'entry-1', ['fp-ben']],
      ['mail', ['fp-ana']]
    ])
  })

  it('does each act its buttons name', async () => {
    const { world, mounted } = await openDialog([ANA, BEN])
    await pick(mounted, 'Ana')
    await click(mounted, 'Email this diff')
    world.store.shareEntry('entry-1')
    await click(mounted, 'Create file')
    await pick(mounted, 'Ben')
    await click(mounted, 'Add an address…')
    await click(mounted, 'Add recipient…')
    expect(world.store.isTrustedOpen).toBe(true)
    expect(world.main.asked).toEqual([
      ['mail', ['fp-ana']],
      ['seal', 'entry-1', ['fp-ana']],
      ['peek'],
      ['pick']
    ])
    await click(mounted, 'Cancel')
    expect(world.store.entryId).toBeNull()
  })

  it('lets the diff go from the header’s close', async () => {
    const { world, mounted } = await openDialog([ANA, BEN])
    mounted.find('button.dialog-close').click()
    expect(world.store.entryId).toBeNull()
  })
})

describe('ShareDiffDialog, on the network', () => {
  it('sends to who is picked, and locks who cannot be reached', async () => {
    const { world, mounted } = await openDialog([ANA, BEN], online)
    expect(mounted.findAll('input[type="checkbox"]:disabled').length).toBe(1)
    await pick(mounted, 'Ana')
    await click(mounted, 'Send now')
    expect(world.main.asked).toEqual([['send', ['fp-ana']]])
  })

  it('says when this machine is on no network', async () => {
    const { mounted } = await openDialog([ANA], ({ nearby }) => {
      Object.assign(nearby, { isEnabled: true, isOnline: false })
    })
    expect(mounted.find('.dialog-note').textContent).toBe('Not connected to a network.')
  })

  it('lists people nearby under the keys, narrowed by the search', async () => {
    const { nearby, mounted } = await openDialog([ANA], (opened) => {
      online(opened)
      Object.assign(opened.nearby, { peers: [DOV, ELA] })
    })
    const names = (): string[] =>
      mounted.findAll('[data-testid="share-nearby"] .rc-name').map((name) => name.textContent)
    expect(names()).toEqual(['Dov', 'Ela'])
    expect(mounted.findAll('.nearby-row.off').length).toBe(1)
    const field = mounted.find('input[type="search"]', HTMLInputElement)
    field.value = 'EL'
    field.dispatchEvent(new Event('input'))
    await mounted.settle()
    expect(names()).toEqual(['Ela'])
    await click(mounted, 'Add')
    expect(nearby.added).toEqual(['fp-ela'])
  })

  it('picks from people nearby alone, with no search, when no key is trusted yet', async () => {
    const { mounted } = await openDialog([], (opened) => {
      online(opened)
      Object.assign(opened.nearby, { peers: [ELA] })
    })
    expect(titleOf(mounted)).toBe('Share diff')
    expect(mounted.findAll('input[type="search"], .listfoot')).toEqual([])
  })
})

describe('ShareDiffDialog, Escape', () => {
  it('clears a query first, then lets the diff go, wherever focus is', async () => {
    const { world, mounted } = await openDialog([ANA, BEN])
    const field = mounted.find('input[type="search"]', HTMLInputElement)
    field.value = 'an'
    field.dispatchEvent(new Event('input'))
    await mounted.settle()
    await escape(mounted)
    expect([field.value, world.store.entryId]).toEqual(['', 'entry-1'])
    await escape(mounted, document.body)
    expect(world.store.entryId).toBeNull()
  })

  it('lets the diff go at once with only people nearby to pick', async () => {
    const { world, mounted } = await openDialog([], ({ nearby }) => {
      Object.assign(nearby, { isEnabled: true, peers: [ELA] })
    })
    await escape(mounted)
    expect(world.store.entryId).toBeNull()
  })

  it('leaves Escape to a pairing under way, and to the field once it reaches it', async () => {
    const { world, nearby, mounted } = await openDialog([ANA, BEN])
    nearby.pairing = { fp: 'fp-dov' }
    await escape(mounted)
    expect(world.store.entryId).toBe('entry-1')
    await escape(mounted, mounted.find('input[type="search"]'))
    expect(world.store.entryId).toBeNull()
  })

  it('ignores other keys, and every key once it is gone', async () => {
    const { world, mounted } = await openDialog([ANA, BEN])
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))
    expect(world.store.entryId).toBe('entry-1')
    mounted.unmount()
    await escape(mounted)
    expect(world.store.entryId).toBe('entry-1')
  })
})

describe('ShareDiffDialog, keys arriving', () => {
  it('reads the keys again when a peer is added, picking it when it was this side’s ask', async () => {
    const { world, nearby, mounted } = await openDialog([ANA, BEN])
    world.main.trusted = [ANA, BEN, CARA]
    nearby.lastAdded = { fp: 'fp-cara', isMine: false }
    await mounted.settle()
    expect(mounted.findAll('.rc-name').map((name) => name.textContent)).toContain('Cara')
    expect(mounted.findAll('.chip-name')).toEqual([])
    nearby.lastAdded = null
    await mounted.settle()
    nearby.lastAdded = { fp: 'fp-cara', isMine: true }
    await mounted.settle()
    expect(mounted.findAll('.chip-name').map((chip) => chip.textContent)).toEqual(['Cara'])
  })

  it('reads the keys again once the naming dialog closes, picking the key just trusted', async () => {
    const { world, mounted } = await openDialog([ANA, BEN])
    const key = { format: 'placeholder', sign: 'sign-public', box: 'box-public' }
    world.store.$patch({
      pendingKey: { key, fingerprint: 'fp-cara', label: 'Cara', vouchedBy: null }
    })
    world.main.trusted = [ANA, BEN, CARA]
    await mounted.settle()
    expect(mounted.findAll('.rc-name').length).toBe(2)
    world.store.$patch({ lastAdded: 'fp-cara' })
    world.store.cancelKey()
    await mounted.settle()
    expect(mounted.findAll('.chip-name').map((chip) => chip.textContent)).toEqual(['Cara'])
  })
})
