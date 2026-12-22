import { describe, expect, it } from 'vitest'
import type { FooterLine } from '../../../../src/Modules/QuickLook/Domain/FooterLine'
import QuickLookCompose from '../../../../src/App/RendererProcess/QuickLook/QuickLookCompose.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

type Sheet = ReturnType<typeof mountComponent>

interface SheetState {
  readonly body?: string
  readonly resolvedLanguage?: string
  readonly canSave?: boolean
  readonly canStepBack?: boolean
  readonly isSaving?: boolean
  readonly isDraftKept?: boolean
  readonly isMac?: boolean
}

const FOOTER: FooterLine = {
  crumb: null,
  hints: [
    { key: 'modS', labelKey: 'common.save' },
    { key: 'modEnter', labelKey: 'quickLookFooter.openInApp' }
  ]
}

function mountSheet(state: SheetState = {}): Sheet {
  return mountComponent(QuickLookCompose, {
    name: 'Greeting',
    language: 'auto',
    footer: FOOTER,
    ...state,
    body: state.body ?? 'hello'
  })
}

function press(sheet: Sheet, key: string, chord: KeyboardEventInit = {}): KeyboardEvent {
  const pressed = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...chord })
  sheet.find('.ql-compose-text').dispatchEvent(pressed)
  return pressed
}

function typeInto(field: HTMLElement, text: string): void {
  Object.assign(field, { ['value']: text })
  field.dispatchEvent(new Event('input'))
}

describe('QuickLookCompose', () => {
  it('passes on what is typed as the body, the name and the language', () => {
    const sheet = mountSheet()
    expect(sheet.find('.ql-compose-text').getAttribute('aria-label')).toBe('Snippet text')
    expect(sheet.find('.ql-compose-name').getAttribute('aria-label')).toBe('Name (optional)')
    typeInto(sheet.find('.ql-compose-text'), 'hi there')
    typeInto(sheet.find('.ql-compose-name'), 'Hi')
    const select = sheet.find('select.ql-compose-lang')
    Object.assign(select, { ['value']: 'json' })
    select.dispatchEvent(new Event('change'))
    expect(sheet.emissions('update:body')).toEqual([['hi there']])
    expect(sheet.emissions('update:name')).toEqual([['Hi']])
    expect(sheet.emissions('update:language')).toEqual([['json']])
  })

  it('keeps the language picker on the left of its footer, and the keys on the right', () => {
    const sheet = mountSheet()
    const foot = sheet.find('.ql-compose-foot')
    expect(foot.querySelector('select.ql-compose-lang')).not.toBeNull()
    expect(foot.querySelector('.ql-foot-crumb')).toBeNull()
    expect(sheet.findAll('.ql-foot-hint').map((hint) => hint.textContent.trim())).toEqual([
      'Ctrl+S Save',
      'Ctrl+↵ Open in Diff Bro'
    ])
  })

  it('spells the footer keys with ⌘ on a Mac', () => {
    const sheet = mountSheet({ isMac: true })
    expect(sheet.findAll('.ql-foot-hint .ql-kbd').map((key) => key.textContent)).toEqual([
      '⌘S',
      '⌘↵'
    ])
  })

  it('marks a draft kept from an earlier summons', async () => {
    const sheet = mountSheet()
    expect(sheet.findAll('.ql-compose-draft')).toEqual([])
    await sheet.setProps({ isDraftKept: true })
    expect(sheet.find('.ql-compose-head .ql-compose-draft').textContent).toBe('Draft')
  })

  it('draws Save with the app’s save icon, never a tick', () => {
    const sheet = mountSheet({ canSave: true })
    const save = sheet.find('.ql-compose-head .btn-primary')
    const drawn = [...save.querySelectorAll('svg.app-icon path')].map((path) =>
      path.getAttribute('d')
    )
    expect(drawn).toEqual([
      'M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z',
      'M17 21v-8H7v8',
      'M7 3v5h8'
    ])
    expect(save.textContent.trim()).toBe('Save')
  })

  it('steps back and saves from its buttons', () => {
    const sheet = mountSheet({ canSave: true })
    sheet.find('.ql-compose-back').click()
    sheet.find('.ql-compose-head .btn-primary').click()
    expect(sheet.emissions('back')).toEqual([[]])
    expect(sheet.emissions('save')).toEqual([[]])
  })

  it('says it is saving while it saves', async () => {
    const sheet = mountSheet({ canSave: true })
    const button = sheet.find('.ql-compose-head .btn-primary')
    expect(button.textContent.trim()).toBe('Save')
    await sheet.setProps({ isSaving: true })
    expect(button.textContent.trim()).toBe('Saving…')
  })

  it('dismisses on Escape without keeping the key from the window', () => {
    const sheet = mountSheet()
    const pressed = press(sheet, 'Escape')
    expect(sheet.emissions('dismiss')).toEqual([[]])
    expect(pressed.defaultPrevented).toBe(false)
  })

  it('saves on the save chord, and opens the main window on its own', () => {
    const sheet = mountSheet({ canSave: true })
    const saved = press(sheet, 's', { metaKey: true })
    press(sheet, 'Enter', { ctrlKey: true })
    expect(sheet.emissions('save')).toEqual([[]])
    expect(sheet.emissions('open')).toEqual([[]])
    expect(saved.defaultPrevented).toBe(true)
  })

  it('keeps the save chord from the page while there is nothing to save', () => {
    const sheet = mountSheet()
    const pressed = press(sheet, 's', { metaKey: true })
    expect(sheet.emissions('save')).toEqual([])
    expect(pressed.defaultPrevented).toBe(true)
  })

  it('steps back on ← from the very start while nothing would be lost', () => {
    const sheet = mountSheet({ canStepBack: true })
    sheet.find('.ql-compose-text', HTMLTextAreaElement).setSelectionRange(0, 0)
    const stepped = press(sheet, 'ArrowLeft')
    expect(sheet.emissions('back')).toEqual([[]])
    expect(stepped.defaultPrevented).toBe(true)
  })

  it('leaves an ordinary key to the text', () => {
    const sheet = mountSheet({ canStepBack: true })
    const typed = press(sheet, 'a')
    expect(typed.defaultPrevented).toBe(false)
    expect(sheet.emissions('back')).toEqual([])
  })

  it('paints the body’s syntax over the text', () => {
    const sheet = mountSheet({ body: 'const answer = 42', resolvedLanguage: 'javascript' })
    const spans = sheet.findAll('.ql-compose-line span')
    expect(spans.some((span) => span.className.startsWith('syn-'))).toBe(true)
    expect(spans.some((span) => span.className === '')).toBe(true)
  })

  it('keeps the painted syntax under the text as it scrolls', () => {
    const sheet = mountSheet()
    const text = sheet.find('.ql-compose-text')
    text.scrollTop = 40
    text.dispatchEvent(new Event('scroll'))
    expect(sheet.find('.ql-compose-hl').scrollTop).toBe(40)
  })

  it('paints plain text while a character is being composed', async () => {
    const sheet = mountSheet({ body: 'const answer = 42', resolvedLanguage: 'javascript' })
    const text = sheet.find('.ql-compose-text')
    text.dispatchEvent(new Event('compositionstart'))
    await sheet.settle()
    expect(text.classList.contains('plain')).toBe(true)
    text.dispatchEvent(new Event('compositionend'))
    await sheet.settle()
    expect(text.classList.contains('plain')).toBe(false)
  })

  it('previews Markdown beside it with its toolbar', () => {
    const sheet = mountSheet({ body: '# Title', resolvedLanguage: 'markdown' })
    expect(sheet.find('.ql-compose-preview h1').textContent).toBe('Title')
    expect(sheet.findAll('.ql-compose-split.previewing')).toHaveLength(1)
  })

  it('previews Jira markup beside it', () => {
    const sheet = mountSheet({ body: 'h1. Title', resolvedLanguage: 'jira' })
    expect(sheet.find('.ql-compose-preview h1').textContent).toBe('Title')
  })

  it('previews nothing for code', () => {
    const sheet = mountSheet({ body: '{}', resolvedLanguage: 'json' })
    expect(sheet.findAll('.ql-compose-preview')).toEqual([])
  })
})
