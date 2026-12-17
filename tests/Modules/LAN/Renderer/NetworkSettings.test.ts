import { describe, expect, it } from 'vitest'
import NetworkSettings from '../../../../src/Modules/LAN/Renderer/NetworkSettings.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { ANA_FP, BEN_FP, type LanWorld, lanWorld } from './lanStoreFake'

type Shown = LanWorld & ReturnType<typeof mountComponent<typeof NetworkSettings>>

const CAL_FP = 'cc'.repeat(16)
const PEERS = [
  { fp: ANA_FP, name: 'Ana', version: 2, isTrusted: true },
  { fp: BEN_FP, name: 'Ben', version: 1, isTrusted: false },
  { fp: CAL_FP, name: 'Cal', version: 2, isTrusted: false }
]

async function shown(state: Record<string, unknown> = {}): Promise<Shown> {
  const world = lanWorld()
  Object.assign(world.main.state, state)
  const { store, pinia } = world
  const mounted = { ...world, ...mountComponent(NetworkSettings, { store }, { pinia }) }
  await mounted.settle()
  world.main.asked.length = 0
  return mounted
}

const nameInput = (mounted: Shown): HTMLInputElement =>
  mounted.find('[data-testid="lan-name"]', HTMLInputElement)
const toggles = (mounted: Shown): HTMLInputElement[] =>
  [...mounted.root.querySelectorAll('.setting-toggle input')].filter(
    (toggle) => toggle instanceof HTMLInputElement
  )

async function typeName(mounted: Shown, text: string, done: Event): Promise<void> {
  nameInput(mounted).value = text
  nameInput(mounted).dispatchEvent(new Event('input'))
  nameInput(mounted).dispatchEvent(done)
  await mounted.settle()
}

describe('NetworkSettings', () => {
  it('reads the settings once shown, and follows the name main holds', async () => {
    const mounted = await shown()
    expect(nameInput(mounted).value).toBe('My Mac')
    mounted.main.told.changed({ ...mounted.main.state, name: 'Studio' })
    await mounted.settle()
    expect(nameInput(mounted).value).toBe('Studio')
  })

  it.each([
    [0, { isEnabled: false }],
    [1, { isVisible: false }],
    [2, { hasPopups: false }]
  ])('turns the setting under toggle %i off', async (index, patch) => {
    const mounted = await shown()
    const toggle = toggles(mounted)[index]
    if (!toggle) throw new Error('no such toggle')
    toggle.checked = false
    toggle.dispatchEvent(new Event('change'))
    await mounted.settle()
    expect(mounted.main.asked[0]).toEqual(['lan:update', patch])
  })

  it('renames on blur or Enter, trimmed', async () => {
    const mounted = await shown()
    await typeName(mounted, '  Studio ', new Event('blur'))
    await typeName(mounted, 'Desk', new KeyboardEvent('keydown', { key: 'Enter' }))
    expect(mounted.main.asked.map(([, patch]) => patch)).toEqual([
      { name: 'Studio' },
      { name: 'Desk' }
    ])
  })

  it.each([
    ['a blank name', '   '],
    ['the same name', 'My Mac']
  ])('puts back %s without asking main', async (_name, text) => {
    const mounted = await shown()
    await typeName(mounted, text, new Event('blur'))
    expect(nameInput(mounted).value).toBe('My Mac')
    expect(mounted.main.asked).toEqual([])
  })

  it('shows the switch and its sentence alone while sharing is off', async () => {
    const mounted = await shown({ isEnabled: false, peers: PEERS })
    expect(toggles(mounted).map((toggle) => [toggle.checked, toggle.disabled])).toEqual([
      [false, false]
    ])
    expect(mounted.findAll('.setting-note').map((note) => note.textContent)).toEqual([
      mounted.find('.setting-toggle + .setting-note').textContent
    ])
    expect(mounted.findAll('[data-testid="lan-name"]')).toEqual([])
    expect(mounted.findAll('h4')).toHaveLength(1)
    expect(mounted.findAll('[data-testid="lan-people"]')).toEqual([])
  })

  it('brings the other switches and the name back once sharing is turned on', async () => {
    const mounted = await shown({ isEnabled: false })
    mounted.main.told.changed({ ...mounted.main.state, isEnabled: true })
    await mounted.settle()
    expect(toggles(mounted).map((toggle) => toggle.disabled)).toEqual([false, false, false])
    expect(nameInput(mounted).disabled).toBe(false)
  })

  it.each([
    ['with no network', { isOnline: false }, 'Not connected to a network.'],
    ['with no one around', { peers: [] }, 'No one found on this network.']
  ])('says so %s', async (_name, state, note) => {
    const mounted = await shown(state)
    expect(mounted.findAll('.dialog-note').at(-1)?.textContent).toBe(note)
  })
})

const rowOf = (mounted: Shown, name: string): HTMLElement => {
  const row = mounted.findAll('.person').find((person) => person.textContent.includes(name))
  if (!row) throw new Error(`no row for ${name}`)
  return row
}

describe('NetworkSettings people', () => {
  it('marks whom it trusts, and asks before it stops sharing with them', async () => {
    const mounted = await shown({ peers: PEERS })
    const ana = rowOf(mounted, 'Ana')
    expect(ana.querySelector('.status')?.textContent).toBe('Trusted')
    ana.querySelector('button')?.click()
    expect(mounted.store.confirmStop).toEqual(PEERS[0])
  })

  it('cannot add someone whose app needs an update', async () => {
    const mounted = await shown({ peers: PEERS })
    const ben = rowOf(mounted, 'Ben')
    expect(ben.querySelector('.status')?.textContent).toBe('Needs update')
    expect(ben.querySelector('button')?.disabled).toBe(true)
  })

  it('adds someone nearby on a click', async () => {
    const mounted = await shown({ peers: PEERS })
    const cal = rowOf(mounted, 'Cal')
    expect(cal.querySelector('.status')).toBeNull()
    cal.querySelector('button')?.click()
    await mounted.settle()
    expect(mounted.main.asked[0]).toEqual(['lan:add', { fingerprint: CAL_FP }])
  })
})
