import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import type { Recipient } from '../../../../src/Modules/Sharing/Renderer/Recipient'
import TrustedKeyList from '../../../../src/Modules/Sharing/Renderer/TrustedKeyList.vue'
import { t } from '../../../../src/Shared/Ui/Locale/t'
import { type Mounted, type PropsOf, mountComponent } from '../../../Shared/Ui/mountComponent'
import { type KeyWorld, openKeyWorld } from './keyWorld'

type Table = Mounted<PropsOf<typeof TrustedKeyList>>

const keyNamed = (label: string): Recipient => ({
  fingerprint: `fp-${label.toLowerCase()}`,
  label,
  email: null
})
const ANA = keyNamed('Ana')
const BEN = keyNamed('Ben')
const FEW = [ANA, BEN]
const MANY = ['Ana', 'Ben', 'Cy', 'Dee', 'Eli', 'Fay'].map(keyNamed)

async function openList(trusted: Recipient[], query?: string): Promise<[Table, KeyWorld]> {
  const world = openKeyWorld()
  world.main.trusted = trusted
  const props = query === undefined ? { store: world.store } : { store: world.store, query }
  const table = mountComponent(TrustedKeyList, props, { pinia: world.pinia })
  await table.settle()
  return [table, world]
}

const shownNames = (table: Table): string[] =>
  table.findAll('li.key button.label').map((label) => label.textContent.trim())

async function search(table: Table, text: string): Promise<void> {
  const field = table.find('input[type="search"]', HTMLInputElement)
  field.value = text
  field.dispatchEvent(new Event('input'))
  await nextTick()
}

async function pickFromMenu(table: Table, place: number, action: string): Promise<void> {
  const pressed = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 9 })
  table.findAll('li.key')[place]?.dispatchEvent(pressed)
  await nextTick()
  document.body.querySelector<HTMLElement>(`.rcm [data-action="${action}"]`)?.click()
  await table.settle()
}

const pictures = (table: Table): string[] =>
  table
    .findAll('li.key .key-mark')
    .map((mark) => [...mark.children].map((cell) => (cell.className === 'on' ? '#' : '.')).join(''))

describe('TrustedKeyList', () => {
  it('reads the keys when it opens and lists them by name, with no search for a few', async () => {
    const [table] = await openList([BEN, ANA])
    expect(shownNames(table)).toEqual(['Ana', 'Ben'])
    expect(table.findAll('input[type="search"]')).toEqual([])
  })

  it('offers its own search past five keys, and clears it', async () => {
    const [table] = await openList(MANY)
    const field = table.find('input[type="search"]', HTMLInputElement)
    expect(field.placeholder).toBe(t('trustedKeysDialog.searchKeys', { count: 6 }))
    expect(table.findAll('.field-search button')).toEqual([])
    await search(table, 'dee')
    expect(shownNames(table)).toEqual(['Dee'])
    table.find(`button[aria-label="${t('share.trustedKeysDialog.clearSearch')}"]`).click()
    await nextTick()
    expect(shownNames(table)).toHaveLength(6)
  })

  it('says its own search matched nothing as the sidebar does, and clears it', async () => {
    const [table] = await openList(MANY)
    await search(table, 'zed')
    expect(table.find('.no-matches').textContent).toContain(t('sidebarSearch.noMatches'))
    expect(table.findAll('ul.keys')).toEqual([])
    table.find('.no-matches button').click()
    await nextTick()
    expect(shownNames(table)).toHaveLength(6)
    expect(table.find('input[type="search"]', HTMLInputElement).value).toBe('')
  })

  it('follows a search it is given instead of its own', async () => {
    const [table] = await openList(MANY, 'fay')
    expect(table.findAll('input[type="search"]')).toEqual([])
    expect(shownNames(table)).toEqual(['Fay'])
    await table.setProps({ query: 'nobody' })
    table.find('.no-matches button').click()
    expect(table.emissions('clearSearch')).toEqual([[]])
  })

  it('shows an empty table, not a miss, when there are no keys and no search', async () => {
    const [table] = await openList([])
    expect(table.findAll('.no-matches')).toEqual([])
    expect(table.findAll('ul.keys li')).toEqual([])
  })

  it('marks the key just added', async () => {
    const [table, world] = await openList(FEW)
    world.store.lastAdded = 'fp-ben'
    await nextTick()
    const marked = table.findAll('li.key.added').map((row) => row.querySelector('.fp')?.textContent)
    expect(marked).toEqual(['fp-b en'])
  })
})

describe('TrustedKeyList, telling keys apart', () => {
  it('draws each key its own picture', async () => {
    const [table] = await openList([
      { fingerprint: 'a1b2c3d4e5f60718', label: 'Ana', email: null },
      { fingerprint: '0f1e2d3c4b5a6978', label: 'Ana', email: null }
    ])
    const [first, second] = pictures(table)
    expect(first).toHaveLength(25)
    expect(second).not.toBe(first)
  })

  it('copies a key’s fingerprint as it is, and says so', async () => {
    const [table, world] = await openList(FEW)
    await pickFromMenu(table, 1, 'copy')
    expect(world.copied).toEqual(['fp-ben'])
    expect(world.notices).toEqual([t('shareNotices.fingerprintCopied')])
    expect(world.main.asked).toEqual([])
  })
})

describe('TrustedKeyList, changing a key', () => {
  it('passes a rename and an address on to main, and says a row is being edited', async () => {
    const [table, world] = await openList(FEW)
    table.findAll('li.key button.label')[0]?.click()
    await nextTick()
    const field = table.find('input.inline-edit', HTMLInputElement)
    field.value = 'Ana K'
    field.dispatchEvent(new Event('input'))
    field.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter' }))
    table.findAll('li.key button.mail')[1]?.click()
    await nextTick()
    const address = table.find('input.inline-edit', HTMLInputElement)
    address.value = 'ben@x.io'
    address.dispatchEvent(new Event('input'))
    address.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter' }))
    await table.settle()
    expect(world.main.asked).toEqual([
      ['rename', 'fp-ana', 'Ana K'],
      ['email', 'fp-ben', 'ben@x.io']
    ])
    expect(table.emissions('editing')).toEqual([[true], [false], [true], [false]])
  })

  it('asks before letting a key go, and reads the table again once it is gone', async () => {
    const [table, world] = await openList(FEW)
    await pickFromMenu(table, 1, 'remove')
    expect(world.store.pendingRemoval).toEqual(BEN)
    await world.store.removePending()
    await table.settle()
    expect(shownNames(table)).toEqual(['Ana'])
  })

  it('reads the table again once a key offered was named', async () => {
    const [table, world] = await openList([])
    world.store.pendingKey = {
      key: { format: 'diffbro-pub-1', sign: 'sign-ana', box: 'box-ana' },
      fingerprint: 'fp-ana',
      label: 'Ana',
      vouchedBy: null
    }
    await nextTick()
    world.main.trusted = [keyNamed('Ana')]
    world.store.cancelKey()
    await table.settle()
    expect(shownNames(table)).toEqual(['Ana'])
  })
})
