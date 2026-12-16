import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import type { FooterLine } from '../../../../../src/Modules/QuickLook/Domain/FooterLine'
import LauncherFooter from '../../../../../src/Modules/QuickLook/Renderer/Components/LauncherFooter.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'

const languageName = (lang: string): string => (lang === 'json' ? 'JSON' : `<${lang}>`)

const ALL_KEYS: FooterLine = {
  crumb: null,
  hints: [
    { key: 'enter', labelKey: 'quickLookResults.enter.edit' },
    { key: 'modC', labelKey: 'quickLookFooter.copy' },
    { key: 'modEnter', labelKey: 'quickLookFooter.openInApp' },
    { key: 'modS', labelKey: 'quickLookFooter.saveAsSnippet' }
  ]
}

const footerOf = (line: FooterLine, isMac = true): HTMLElement =>
  mountComponent(LauncherFooter, { line, isMac, languageName }).root

const textOf = (element: Element | null): string =>
  element?.textContent.replaceAll(/\s+/g, ' ').trim() ?? ''

const hintsOf = (line: FooterLine, isMac: boolean): string[] =>
  [...footerOf(line, isMac).querySelectorAll('.ql-foot-hint')].map((hint) => textOf(hint))

const crumbOf = (crumb: FooterLine['crumb']): string =>
  textOf(footerOf({ crumb, hints: [] }).querySelector('.ql-foot-crumb'))

describe('LauncherFooter', () => {
  it('spells each chord with ⌘ on a Mac', () => {
    expect(hintsOf(ALL_KEYS, true)).toEqual([
      '↵ Edit',
      '⌘C Copy',
      '⌘↵ Open in Diff Bro',
      '⌘S Save as snippet'
    ])
  })

  it('spells each chord with Ctrl elsewhere', () => {
    expect(hintsOf(ALL_KEYS, false)).toEqual([
      '↵ Edit',
      'Ctrl+C Copy',
      'Ctrl+↵ Open in Diff Bro',
      'Ctrl+S Save as snippet'
    ])
  })

  it('names what is selected as a status, with its language', () => {
    const footer = footerOf({ crumb: { key: 'quickLookFooter.snippet', lang: 'json' }, hints: [] })
    const crumb = footer.querySelector('.ql-foot-crumb')
    expect(crumb?.getAttribute('role')).toBe('status')
    expect(textOf(crumb)).toBe('Snippet · JSON')
  })

  it('names a tool by its group, and a copy by its name', () => {
    expect(crumbOf({ key: 'quickLookFooter.tool', groupKey: 'quickLook.library' })).toBe(
      'Tool · Library'
    )
    expect(crumbOf({ key: 'quickLookFooter.copied', name: 'Payload' })).toBe('Copied Payload')
  })

  it('fills a crumb that names no word with blanks', () => {
    expect(crumbOf({ key: 'quickLookFooter.tool' })).toBe('Tool ·')
    expect(crumbOf({ key: 'quickLookFooter.snippet' })).toBe('Snippet · <>')
    expect(crumbOf({ key: 'quickLookFooter.copied' })).toBe('Copied')
  })

  it('leaves the left blank when nothing is selected', () => {
    const crumb = footerOf({ crumb: null, hints: [] }).querySelector('.ql-foot-crumb')
    expect(crumb?.textContent).toBe('')
  })

  it('puts what the lead slot holds in place of the crumb', () => {
    const footer = mountComponent(
      LauncherFooter,
      { line: ALL_KEYS, isMac: true, languageName },
      { slots: { lead: () => h('select', { class: 'picker' }) } }
    )
    expect(footer.findAll('.ql-foot-crumb')).toEqual([])
    expect(footer.findAll('.ql-foot > select.picker')).toHaveLength(1)
  })
})
