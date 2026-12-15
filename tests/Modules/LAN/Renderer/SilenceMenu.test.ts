import { describe, expect, it, vi } from 'vitest'
import SilenceMenu from '../../../../src/Modules/LAN/Renderer/SilenceMenu.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { type LanWorld, lanWorld } from './lanStoreFake'

type Shown = LanWorld & ReturnType<typeof mountComponent<typeof SilenceMenu>>

const TRIGGER = 'button[aria-haspopup="menu"]'

async function openMenu(): Promise<Shown> {
  const world = lanWorld()
  const { store, pinia } = world
  const mounted = { ...world, ...mountComponent(SilenceMenu, { store }, { pinia }) }
  vi.spyOn(mounted.find(TRIGGER), 'getBoundingClientRect').mockReturnValue(
    new DOMRect(40, 100, 90, 26)
  )
  mounted.find(TRIGGER).click()
  await mounted.settle()
  return mounted
}

const labels = (mounted: Shown): string[] =>
  mounted.findAll('[role="menuitem"] .ctx-label').map((label) => label.textContent)

describe('SilenceMenu', () => {
  it('sits in the offer row at the height of the buttons beside it', () => {
    const { store, pinia } = lanWorld()
    const mounted = mountComponent(SilenceMenu, { store }, { pinia })
    expect(mounted.find(TRIGGER).className).toBe('btn')
  })

  it('opens under its button with the timed choices first, the first one focused', async () => {
    const mounted = await openMenu()
    expect(mounted.find(TRIGGER).getAttribute('aria-expanded')).toBe('true')
    const menu = mounted.find('[role="menu"]')
    expect([menu.style.left, menu.style.top]).toEqual(['40px', '130px'])
    expect(labels(mounted)).toEqual([
      '1 minute',
      '5 minutes',
      '10 minutes',
      '30 minutes',
      '1 hour',
      '1 day',
      'Forever'
    ])
    expect(document.activeElement).toBe(mounted.findAll('[role="menuitem"]')[0])
    expect(mounted.emissions('open')).toEqual([[true]])
  })

  it('silences for the length picked, and closes', async () => {
    const mounted = await openMenu()
    mounted.findAll('[role="menuitem"]')[4]?.click()
    await mounted.settle()
    expect(mounted.main.asked[0]).toEqual(['lan:silence', { choice: 60 }])
    expect(mounted.findAll('[role="menu"]')).toEqual([])
    expect(mounted.emissions('open')).toEqual([[true], [false]])
  })

  it('turns popups off for good when forever is picked', async () => {
    const mounted = await openMenu()
    mounted.find('.ctx-item.forever').click()
    await mounted.settle()
    expect(mounted.main.asked[0]).toEqual(['lan:silence', { choice: 'forever' }])
  })

  it.each([
    [
      'its button again',
      (mounted: Shown): void => {
        mounted.find(TRIGGER).click()
      }
    ],
    [
      'a press outside it',
      (mounted: Shown): void =>
        void mounted.find('.ctx-backdrop').dispatchEvent(new Event('pointerdown'))
    ],
    [
      'Escape',
      (mounted: Shown): void =>
        void mounted
          .find('[role="menu"]')
          .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    ]
  ])('closes on %s, silencing nothing', async (_name, close) => {
    const mounted = await openMenu()
    close(mounted)
    await mounted.settle()
    expect(mounted.findAll('[role="menu"]')).toEqual([])
    expect(mounted.main.asked).toEqual([])
  })

  it('stays open on a press inside it', async () => {
    const mounted = await openMenu()
    mounted.find('[role="menu"]').dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await mounted.settle()
    expect(mounted.findAll('[role="menu"]')).toHaveLength(1)
  })
})
