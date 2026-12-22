import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import SnippetNameField from '../../../../src/App/RendererProcess/Snippets/SnippetNameField.vue'
import { useSnippetStore } from '../../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

function mountField(
  props: { readonly modelValue: string; readonly isReadOnly?: boolean } = { modelValue: 'Dep' }
): ReturnType<typeof mountComponent> {
  const mounted = mountComponent(SnippetNameField, props, {
    slots: { default: () => h('em', { class: 'slotted' }, 'hint') }
  })
  useSnippetStore().entries = [{ name: 'Deploy notes', secret: false, tags: [], history: [] }]
  return mounted
}

describe('SnippetNameField', () => {
  it('shows what was typed, then the rest of the name it completes to', async () => {
    const mounted = mountField()
    await mounted.settle()
    expect(mounted.find('.ghost-typed').textContent).toBe('Dep')
    expect(mounted.find('.ghost-rest').textContent).toBe('loy notes')
    expect(mounted.find('.slotted').textContent).toBe('hint')
  })

  it('offers no completion and marks the box while it is read-only', async () => {
    const mounted = mountField({ modelValue: 'Dep', isReadOnly: true })
    await mounted.settle()
    expect(mounted.find('.ghost-rest').textContent).toBe('')
    expect(mounted.find('.ghost-field').classList.contains('ro')).toBe(true)
    expect(mounted.find('input', HTMLInputElement).readOnly).toBe(true)
  })

  it('marks the box when the name is missing, and hooks the input for its surface', () => {
    const mounted = mountComponent(SnippetNameField, {
      modelValue: '',
      isInvalid: true,
      inputClass: 'doc-name-input',
      placeholder: 'Snippet name'
    })
    expect(mounted.find('.ghost-field').classList.contains('invalid')).toBe(true)
    const input = mounted.find('input.doc-name-input', HTMLInputElement)
    expect(input.placeholder).toBe('Snippet name')
    expect(input.hasAttribute('aria-label')).toBe(false)
  })

  it('takes a name of its own where no label wraps it', () => {
    const mounted = mountComponent(SnippetNameField, { modelValue: '', label: 'Name (optional)' })
    expect(mounted.find('input', HTMLInputElement).getAttribute('aria-label')).toBe(
      'Name (optional)'
    )
  })

  it('takes the completion on Tab', async () => {
    const mounted = mountField()
    await mounted.settle()
    const input = mounted.find('input', HTMLInputElement)
    input.setSelectionRange(3, 3)
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
    expect(mounted.emissions('update:modelValue')).toEqual([['Deploy notes']])
  })

  it('passes what is typed up as the name', () => {
    const mounted = mountField()
    const input = mounted.find('input', HTMLInputElement)
    input.value = 'Depot'
    input.dispatchEvent(new Event('input'))
    expect(mounted.emissions('update:modelValue')).toEqual([['Depot']])
  })

  it('keeps the ghost under the caret as the input scrolls sideways', () => {
    const mounted = mountField()
    const input = mounted.find('input', HTMLInputElement)
    input.scrollLeft = 40
    input.dispatchEvent(new Event('scroll'))
    expect(mounted.find('.ghost-layer').scrollLeft).toBe(40)
  })
})
