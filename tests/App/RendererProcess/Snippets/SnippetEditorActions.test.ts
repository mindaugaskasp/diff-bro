import { describe, expect, it } from 'vitest'
import { type Ref, type VNode, defineComponent, h, ref } from 'vue'
import { useClaudeStore } from '../../../../src/App/RendererProcess/Claude/useClaudeStore'
import SnippetEditorActions from '../../../../src/App/RendererProcess/Snippets/SnippetEditorActions.vue'
import { useSnippetStore } from '../../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { useTabsStore } from '../../../../src/App/RendererProcess/Tabs/useTabsStore'
import { type PropsOf, mountComponent } from '../../../Shared/Ui/mountComponent'

type Props = PropsOf<typeof SnippetEditorActions>
type Mounted = ReturnType<typeof mountComponent>

const RESTING_PROPS = { isEditing: false, language: 'plaintext', hasContent: true, canSave: true }

function mountActions(changes: Partial<Props> = {}): Mounted {
  return mountComponent(SnippetEditorActions, { ...RESTING_PROPS, ...changes })
}

function buttonNamed(mounted: Mounted, name: string): HTMLButtonElement {
  const found = mounted
    .findAll('button')
    .find((button) => button.getAttribute('aria-label') === name)
  if (!(found instanceof HTMLButtonElement)) throw new Error(`no button named ${name}`)
  return found
}

async function pickFromMenu(mounted: Mounted, label: string): Promise<void> {
  buttonNamed(mounted, 'More snippet actions').click()
  await mounted.settle()
  const row = mounted.findAll('.ctx-item').find((choice) => choice.textContent.includes(label))
  if (!row) throw new Error(`no menu row ${label}`)
  row.click()
  await mounted.settle()
}

describe('SnippetEditorActions: the buttons a snippet has', () => {
  it('offers compare, copy, history and save to a plain snippet', () => {
    const mounted = mountActions({ canCompare: true })
    const names = mounted.findAll('button[aria-label]').map((button) => button.ariaLabel)
    expect(names).toEqual([
      'Format as another type',
      'Compare with…',
      'Copy',
      'More snippet actions',
      'History',
      'Save'
    ])
  })

  it.each(['mermaid', 'php', 'markdown'])('offers no Format to a %s snippet', (language) => {
    const mounted = mountActions({ language })
    expect(mounted.findAll('.fmt-split')).toEqual([])
  })

  it('asks for each action its button names', () => {
    const mounted = mountActions({ canCompare: true })
    for (const name of ['Compare with…', 'Copy', 'Save']) buttonNamed(mounted, name).click()
    expect([mounted.emissions('compare'), mounted.emissions('copy')]).toEqual([[[]], [[]]])
    expect(mounted.emissions('save')).toEqual([[]])
  })

  it('holds the actions the snippet cannot take', () => {
    const mounted = mountActions({ hasContent: false, canSave: false })
    expect(buttonNamed(mounted, 'Compare with…').disabled).toBe(true)
    expect(buttonNamed(mounted, 'Copy').disabled).toBe(true)
    expect(buttonNamed(mounted, 'Save').disabled).toBe(true)
    expect(buttonNamed(mounted, 'History').disabled).toBe(true)
  })

  it('offers a picture of a diagram, held while it is edited', async () => {
    const mounted = mountActions({ language: 'mermaid' })
    buttonNamed(mounted, 'Capture').click()
    expect(mounted.emissions('capture')).toEqual([[]])
    expect(mounted.find('[aria-haspopup="menu"]').dataset['tour']).toBe('snippet-repair')
    await mounted.setProps({ isEditing: true })
    expect(buttonNamed(mounted, 'Capture').disabled).toBe(true)
  })

  it('offers no picture of a secret, and a reveal toggle instead', async () => {
    const mounted = mountActions({ language: 'mermaid', isSecret: true, isMasked: true })
    expect(mounted.findAll('button[aria-label="Capture"]')).toEqual([])
    const reveal = buttonNamed(mounted, 'Show')
    expect(reveal.dataset['tip']).toBe('Show the contents')
    reveal.click()
    expect(mounted.emissions('reveal')).toEqual([[]])
    await mounted.setProps({ isMasked: false })
    expect(buttonNamed(mounted, 'Hide').dataset['tip']).toBe('Hide the contents again')
  })

  it('leaves the save to the proposal bar while a proposal is reviewed', async () => {
    const mounted = mountActions()
    const tabs = useTabsStore()
    tabs.init()
    useClaudeStore().reviewing = { [tabs.activeId ?? '']: 'proposal-1' }
    await mounted.settle()
    expect(mounted.findAll('button.btn-primary')).toEqual([])
  })

  it('keeps the save when the tab under review is another one', async () => {
    const mounted = mountActions()
    useTabsStore().init()
    useClaudeStore().reviewing = { elsewhere: 'proposal-1' }
    await mounted.settle()
    expect(mounted.findAll('button.btn-primary')).toHaveLength(1)
  })
})

describe('SnippetEditorActions: history', () => {
  it('opens the history of a snippet that has one', async () => {
    const mounted = mountActions({ snippetId: 'sn-1' })
    useSnippetStore().entries = [
      {
        id: 'sn-1',
        name: 'Kept',
        secret: false,
        tags: [],
        history: [{ savedAt: 1, iv: 'a', data: 'b' }]
      }
    ]
    await mounted.settle()
    const history = buttonNamed(mounted, 'History')
    expect(history.disabled).toBe(false)
    history.click()
    expect(mounted.emissions('history')).toEqual([[]])
  })

  it('holds the history of a snippet saved only once', async () => {
    const mounted = mountActions({ snippetId: 'sn-1' })
    useSnippetStore().entries = [{ id: 'sn-1', name: 'Kept', secret: false, tags: [], history: [] }]
    await mounted.settle()
    expect(buttonNamed(mounted, 'History').disabled).toBe(true)
  })
})

describe('SnippetEditorActions: the More menu', () => {
  it('asks for the history from the menu', async () => {
    const mounted = mountActions({ snippetId: 'sn-1' })
    await pickFromMenu(mounted, 'History')
    expect(mounted.emissions('history')).toEqual([[]])
  })

  it('asks for a repair of a diagram from the menu', async () => {
    const mounted = mountActions({ language: 'mermaid', canRepair: true })
    await pickFromMenu(mounted, 'Repair')
    expect(mounted.emissions('repair')).toEqual([[]])
  })

  it('asks to save as a file from the menu', async () => {
    const mounted = mountActions()
    await pickFromMenu(mounted, 'Export as file…')
    expect(mounted.emissions('saveAsFile')).toEqual([[]])
  })
})

describe('SnippetEditorActions: format and copy feedback', () => {
  it('formats the content and hands the result up', () => {
    const mounted = mountActions({ content: '{"a":1}', language: 'json' })
    mounted.find('.fmt-main').click()
    expect(mounted.emissions('replaceContent')).toEqual([['{\n  "a": 1\n}']])
  })

  it('holds the format while a secret is masked, or while there is nothing to format', async () => {
    const mounted = mountActions({ content: '{"a":1}', isSecret: true, isMasked: true })
    expect(mounted.find('.fmt-main', HTMLButtonElement).disabled).toBe(true)
    await mounted.setProps({ isMasked: false, content: '  ' })
    expect(mounted.find('.fmt-main', HTMLButtonElement).disabled).toBe(true)
    await mounted.setProps({ content: '{}' })
    expect(mounted.find('.fmt-main', HTMLButtonElement).disabled).toBe(false)
  })

  it('takes a format type the reader picks', async () => {
    const mounted = mountActions({ content: '<a><b>1</b></a>', language: 'json' })
    buttonNamed(mounted, 'Format as another type').click()
    await mounted.settle()
    mounted
      .findAll('.ctx-item')
      .find((row) => row.textContent.trim() === 'XML')
      ?.click()
    await mounted.settle()
    expect(mounted.emissions('replaceContent')).toEqual([['<a>\n  <b>1</b>\n</a>']])
  })

  it('flashes the copy button when the parent says the copy landed', async () => {
    const actions: Ref<{ flash: () => void } | null> = ref(null)
    const holder = defineComponent({
      setup: () => (): VNode => h(SnippetEditorActions, { ref: actions, ...RESTING_PROPS })
    })
    const mounted = mountComponent(holder, {})
    actions.value?.flash()
    await mounted.settle()
    const copy = buttonNamed(mounted, 'Copy')
    expect(copy.classList.contains('copied')).toBe(true)
    expect(copy.dataset['tip']).toBe('Copied')
  })

  it('tips the copy button with what it does at rest', () => {
    expect(buttonNamed(mountActions(), 'Copy').dataset['tip']).toBe(
      'Copy the contents to the clipboard'
    )
  })
})
