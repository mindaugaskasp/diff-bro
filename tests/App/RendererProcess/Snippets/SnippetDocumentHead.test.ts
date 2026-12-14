import { describe, expect, it } from 'vitest'
import { type Ref, type VNode, defineComponent, h, ref } from 'vue'
import SnippetDocumentHead from '../../../../src/App/RendererProcess/Snippets/SnippetDocumentHead.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

interface Head {
  readonly tagValues: () => { tags: string[]; tagColors: Record<string, string> } | null
  readonly focusTags: () => void
  readonly focusName: () => void
}

interface Heard {
  readonly editName: number
  readonly editTags: number
  readonly tagsChange: string[][]
  readonly names: string[]
}

interface HeadOptions {
  readonly isReadOnly?: boolean
  readonly isEditing?: boolean
  readonly isNameNeeded?: boolean
  readonly name?: string
  readonly initialTags?: readonly string[]
}

interface MountedHead {
  readonly head: Ref<Head | null>
  readonly heard: Heard
  readonly mounted: ReturnType<typeof mountComponent>
}

function mountHead(options: HeadOptions = {}): MountedHead {
  const head = ref<Head | null>(null)
  const heard = {
    editName: 0,
    editTags: 0,
    tagsChange: new Array<string[]>(),
    names: new Array<string>()
  }
  const listeners = {
    onEditName: (): void => {
      heard.editName += 1
    },
    onEditTags: (): void => {
      heard.editTags += 1
    },
    onTagsChange: (tags: string[]): void => {
      heard.tagsChange.push(tags)
    },
    ['onUpdate:name']: (name: string): void => {
      heard.names.push(name)
    }
  }
  const holder = defineComponent({
    setup: () => (): VNode => h(SnippetDocumentHead, { ref: head, ...options, ...listeners })
  })
  return { head, heard, mounted: mountComponent(holder, {}) }
}

function headOf(head: Ref<Head | null>): Head {
  if (!head.value) throw new Error('the head did not mount')
  return head.value
}

function typeTag(mounted: ReturnType<typeof mountComponent>, typed: string): void {
  const input = mounted.find('input.taginput', HTMLInputElement)
  input.value = typed
  input.dispatchEvent(new Event('input'))
}

describe('SnippetDocumentHead: the name', () => {
  it('asks to edit when a read-only name is pressed, and not when it is editable', () => {
    const readOnly = mountHead()
    readOnly.mounted.find('label.doc-name').dispatchEvent(new MouseEvent('mousedown'))
    expect(readOnly.heard.editName).toBe(1)
    const editable = mountHead({ isReadOnly: false })
    editable.mounted.find('label.doc-name').dispatchEvent(new MouseEvent('mousedown'))
    expect(editable.heard.editName).toBe(0)
  })

  it('asks for a name when one is needed, and names the field otherwise', () => {
    const needed = mountHead({ isNameNeeded: true })
    expect(needed.mounted.find('.ghost-field input', HTMLInputElement).placeholder).toBe(
      'A snippet needs a name to save.'
    )
    expect(needed.mounted.find('.ghost-field').classList.contains('invalid')).toBe(true)
  })

  it('names the field when no name is asked for', () => {
    const { mounted } = mountHead()
    expect(mounted.find('.ghost-field input', HTMLInputElement).placeholder).toBe('Snippet name…')
  })

  it('previews a templated name only while editing', async () => {
    const editing = mountHead({ isEditing: true, isReadOnly: false, name: 'Notes {{date}}' })
    await editing.mounted.settle()
    expect(editing.mounted.findAll('.name-templates')).toHaveLength(1)
  })

  it('passes a typed name up', () => {
    const { mounted, heard } = mountHead({ isReadOnly: false })
    const input = mounted.find('.ghost-field input', HTMLInputElement)
    input.value = 'Renamed'
    input.dispatchEvent(new Event('input'))
    expect(heard.names).toEqual(['Renamed'])
  })

  it('focuses the name field on request', () => {
    const { head, mounted } = mountHead({ isReadOnly: false })
    headOf(head).focusName()
    expect(document.activeElement).toBe(mounted.find('.ghost-field input'))
  })
})

describe('SnippetDocumentHead: the tags', () => {
  it('asks to edit the tags from a read-only head', () => {
    const { mounted, heard } = mountHead({ initialTags: ['ops'] })
    mounted.find('button.add-pill').click()
    expect(heard.editTags).toBe(1)
  })

  it('passes a changed tag set up', async () => {
    const { mounted, heard } = mountHead({ isReadOnly: false })
    typeTag(mounted, 'ops')
    await mounted.settle()
    expect(heard.tagsChange).toEqual([['ops']])
  })

  it('hands back the tags, with what was still typed, for a save', () => {
    const { head, mounted } = mountHead({ isReadOnly: false, initialTags: ['ops'] })
    typeTag(mounted, 'infra')
    expect(headOf(head).tagValues()).toEqual({
      tags: ['ops', 'infra'],
      tagColors: { infra: '#e9687e' }
    })
  })

  it('holds the save and takes the focus back for a tag nested too deep', () => {
    const { head, mounted } = mountHead({ isReadOnly: false })
    typeTag(mounted, 'a/b/c/d/e/f/g/h/i/j')
    expect(headOf(head).tagValues()).toBeNull()
    expect(document.activeElement).toBe(mounted.find('input.taginput'))
  })

  it('focuses the tag field on request', () => {
    const { head, mounted } = mountHead({ isReadOnly: false })
    headOf(head).focusTags()
    expect(document.activeElement).toBe(mounted.find('input.taginput'))
  })

  it('hands back nothing and focuses nothing once the head is gone', () => {
    const { head, mounted } = mountHead({ isReadOnly: false })
    const kept = headOf(head)
    mounted.unmount()
    expect(kept.tagValues()).toBeNull()
    expect(() => {
      kept.focusTags()
      kept.focusName()
    }).not.toThrow()
  })
})
