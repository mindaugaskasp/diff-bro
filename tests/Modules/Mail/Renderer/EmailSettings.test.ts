import { describe, expect, it } from 'vitest'
import EmailSettings from '../../../../src/Modules/Mail/Renderer/EmailSettings.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { openEmailWorld } from './emailWorld'

const KEPT = { subjectTemplate: 'Diff {name}', noteTemplate: 'Hi', revealAfterCreate: false }

function typeInto(field: HTMLInputElement | HTMLTextAreaElement, typed: string): void {
  Object.assign(field, { value: typed }).dispatchEvent(new Event('input'))
}

describe('EmailSettings', () => {
  it('shows the kept templates and the reveal preference', () => {
    const world = openEmailWorld(KEPT)
    const mounted = mountComponent(EmailSettings, { store: world.store }, { pinia: world.pinia })
    expect(mounted.find('input[type="text"]', HTMLInputElement).value).toBe('Diff {name}')
    expect(mounted.find('textarea', HTMLTextAreaElement).value).toBe('Hi')
    expect(mounted.find('input[type="checkbox"]', HTMLInputElement).checked).toBe(false)
  })

  it('is titled as the rail names it', () => {
    const world = openEmailWorld(KEPT)
    const mounted = mountComponent(EmailSettings, { store: world.store }, { pinia: world.pinia })
    expect(mounted.find('h4').textContent).toBe('Email')
  })

  it('says under the subject what is filled in, in a quiet note and no callout', () => {
    const world = openEmailWorld(KEPT)
    const mounted = mountComponent(EmailSettings, { store: world.store }, { pinia: world.pinia })
    const note = mounted.find('.field + p.setting-note')
    expect(note.previousElementSibling?.querySelector('input[type="text"]')).not.toBeNull()
    expect(note.textContent).toBe('{name} and {expires} are filled in from the diff.')
    expect([...note.querySelectorAll('code')].map((code) => code.textContent)).toEqual([
      '{name}',
      '{expires}'
    ])
    expect(mounted.findAll('.hint')).toEqual([])
  })

  it('keeps the subject and the note as they are typed', () => {
    const world = openEmailWorld(KEPT)
    const mounted = mountComponent(EmailSettings, { store: world.store }, { pinia: world.pinia })
    typeInto(mounted.find('input[type="text"]', HTMLInputElement), 'New {name}')
    typeInto(mounted.find('textarea', HTMLTextAreaElement), 'Note')
    expect(world.store.subjectTemplate).toBe('New {name}')
    expect(world.store.noteTemplate).toBe('Note')
    expect(world.kept.at(-1)).toEqual({
      subjectTemplate: 'New {name}',
      noteTemplate: 'Note',
      revealAfterCreate: false
    })
  })

  it('keeps the reveal preference when it is ticked', () => {
    const world = openEmailWorld(KEPT)
    const mounted = mountComponent(EmailSettings, { store: world.store }, { pinia: world.pinia })
    mounted.find('input[type="checkbox"]').click()
    expect(world.store.shouldRevealAfterCreate).toBe(true)
  })

  it('puts every template back to its default', async () => {
    const world = openEmailWorld(KEPT)
    const mounted = mountComponent(EmailSettings, { store: world.store }, { pinia: world.pinia })
    mounted.find('button.btn-sm').click()
    await mounted.settle()
    expect(mounted.find('input[type="text"]', HTMLInputElement).value).toBe('Sealed diff: {name}')
    expect(mounted.find('textarea', HTMLTextAreaElement).value).toBe('')
    expect(mounted.find('input[type="checkbox"]', HTMLInputElement).checked).toBe(true)
  })
})
