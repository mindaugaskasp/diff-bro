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
    expect(mounted.findAll('.hint code').map((code) => code.textContent)).toEqual([
      '{name}',
      '{expires}'
    ])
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
