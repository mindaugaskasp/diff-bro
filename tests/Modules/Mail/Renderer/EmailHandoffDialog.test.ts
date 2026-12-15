import { describe, expect, it } from 'vitest'
import EmailHandoffDialog from '../../../../src/Modules/Mail/Renderer/EmailHandoffDialog.vue'
import { type Mounted, type PropsOf, mountComponent } from '../../../Shared/Ui/mountComponent'
import { type EmailWorld, openEmailWorld } from './emailWorld'

const ANA = { fingerprint: 'fp-ana', label: 'Ana', email: 'ana@example.com' }
const BEN = { fingerprint: 'fp-ben', label: 'Ben', email: 'ben@example.com' }

interface Desk {
  readonly world: EmailWorld
  readonly mounted: Mounted<PropsOf<typeof EmailHandoffDialog>>
}

function composedDesk(noteTemplate = 'Here it is'): Desk {
  const world = openEmailWorld({ noteTemplate })
  world.store.compose({
    entry: { name: 'diff' },
    recipientFps: ['fp-ana', 'fp-ben'],
    to: [ANA, BEN]
  })
  const mounted = mountComponent(EmailHandoffDialog, { store: world.store }, { pinia: world.pinia })
  return { world, mounted }
}

const primary = (desk: Desk): HTMLButtonElement =>
  desk.mounted.find('button[type="submit"]', HTMLButtonElement)

describe('EmailHandoffDialog', () => {
  it('draws nothing until a hand-off is composed', () => {
    const world = openEmailWorld()
    mountComponent(EmailHandoffDialog, { store: world.store }, { pinia: world.pinia })
    expect(document.body.querySelector('[role="dialog"]')).toBeNull()
  })

  it('lists each recipient by name and address, with the saved note filled in', () => {
    const desk = composedDesk()
    const chips = desk.mounted.findAll('li.chip')
    expect(chips.map((chip) => chip.querySelector('.who')?.textContent)).toEqual(['Ana', 'Ben'])
    expect(chips.map((chip) => chip.querySelector('.addr')?.textContent)).toEqual([
      'ana@example.com',
      'ben@example.com'
    ])
    expect(desk.mounted.find('textarea', HTMLTextAreaElement).value).toBe('Here it is')
    expect(desk.mounted.find('.strip strong').textContent).toBe('paste it into the draft')
  })

  it('sends the edited note, and says it is creating until main answers', async () => {
    const desk = composedDesk()
    const note = desk.mounted.find('textarea', HTMLTextAreaElement)
    note.value = 'Edited'
    note.dispatchEvent(new Event('input'))
    expect(primary(desk).textContent.trim()).toBe('Create & open mail')
    desk.mounted.find('form').dispatchEvent(new Event('submit', { cancelable: true }))
    await desk.mounted.settle()
    expect(desk.world.requests.map((request) => request.note)).toEqual(['Edited'])
    expect(primary(desk).disabled).toBe(true)
    expect(primary(desk).textContent.trim()).toBe('Creating…')
    desk.world.answerAll({ ok: true, value: { kind: 'cancelled', path: '/out/a.diffbro' } })
    await desk.mounted.settle()
    expect(desk.world.store.draft).toBeNull()
    expect(document.body.querySelector('[role="dialog"]')).toBeNull()
  })

  it('closes on Cancel and on the close button, sending nothing', async () => {
    const desk = composedDesk()
    desk.mounted.find('button.btn-ghost').click()
    await desk.mounted.settle()
    expect(desk.world.store.draft).toBeNull()
    const again = composedDesk()
    again.mounted.find('button.dialog-close').click()
    await again.mounted.settle()
    expect(again.world.store.draft).toBeNull()
    expect([...desk.world.requests, ...again.world.requests]).toEqual([])
  })
})
