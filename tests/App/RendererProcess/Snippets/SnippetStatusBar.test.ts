import { describe, expect, it } from 'vitest'
import SnippetStatusBar from '../../../../src/App/RendererProcess/Snippets/SnippetStatusBar.vue'
import { useSettingsStore } from '../../../../src/App/RendererProcess/Settings/useSettingsStore'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

type Mounted = ReturnType<typeof mountComponent>

const sideText = (mounted: Mounted): string =>
  mounted.findAll('.es-side')[0]?.textContent.replaceAll(/\s+/gu, ' ').trim() ?? ''

const buttonNamed = (mounted: Mounted, name: string): HTMLElement => {
  const found = mounted
    .findAll('button.es-btn')
    .find((button) => button.getAttribute('aria-label') === name)
  if (!found) throw new Error(`no button named ${name}`)
  return found
}

describe('SnippetStatusBar: the counts side', () => {
  it('counts lines and characters, and says nothing else at rest', () => {
    const mounted = mountComponent(SnippetStatusBar, { content: 'ab\ncd' })
    expect(sideText(mounted)).toBe('2 lines · 5 characters')
    expect(mounted.findAll('.es-opened')).toEqual([])
  })

  it('counts an empty snippet by the defaults', () => {
    expect(sideText(mountComponent(SnippetStatusBar, {}))).toBe('1 line · 0 characters')
  })

  it('names the folder an opened file came from', () => {
    const mounted = mountComponent(SnippetStatusBar, { content: 'x', openedFrom: '/work' })
    expect(mounted.find('.es-opened').dataset['tip']).toBe('/work')
    expect(sideText(mounted)).toContain('Opened from /work · not in your library yet ·')
  })

  it('shows the caret while editing, and not while only viewing', async () => {
    const mounted = mountComponent(SnippetStatusBar, {
      content: 'x',
      cursor: { line: 3, column: 7 },
      isEditing: false
    })
    expect(sideText(mounted)).not.toContain('Ln 3')
    await mounted.setProps({ isEditing: true })
    expect(sideText(mounted)).toContain('Ln 3, Col 7 ·')
    await mounted.setProps({ cursor: null })
    expect(sideText(mounted)).not.toContain('Ln')
  })

  it('offers the blanks of a fillable snippet', () => {
    const mounted = mountComponent(SnippetStatusBar, {
      content: 'Hi {{who}}',
      language: 'markdown'
    })
    expect(sideText(mounted)).toMatch(/characters ·/u)
    expect(mounted.find('.tt-trigger').textContent).toContain('1 template tag')
  })

  it('offers no blanks for a diagram', () => {
    const mounted = mountComponent(SnippetStatusBar, { content: 'Hi {{who}}', language: 'mermaid' })
    expect(sideText(mounted)).toBe('1 line · 10 characters')
    expect(mounted.findAll('.tt')).toEqual([])
  })
})

describe('SnippetStatusBar: the view side', () => {
  it('switches between the rendered and the plain view of a preview', () => {
    const mounted = mountComponent(SnippetStatusBar, { hasPreview: true, isPlain: false })
    const [rendered, plain] = mounted.findAll('.es-view:not(.es-layout) button')
    expect(rendered?.getAttribute('aria-pressed')).toBe('true')
    expect(plain?.classList.contains('on')).toBe(false)
    plain?.click()
    rendered?.click()
    expect(mounted.emissions('update:isPlain')).toEqual([[true], [false]])
  })

  it('marks the plain view when it is shown', () => {
    const mounted = mountComponent(SnippetStatusBar, { hasPreview: true, isPlain: true })
    expect(
      mounted.findAll('.es-view button.on').map((button) => button.textContent.trim())
    ).toEqual(['Plain'])
  })

  it('sets a rendered document as a page or a column, and remembers which', async () => {
    const mounted = mountComponent(SnippetStatusBar, { hasPreview: true, isPlain: false })
    const settings = useSettingsStore()
    const [page, column] = mounted.findAll('.es-layout button')
    expect(mounted.find('.es-layout').getAttribute('aria-label')).toBe('Layout')
    expect(page?.getAttribute('aria-pressed')).toBe('true')
    column?.click()
    await mounted.settle()
    expect(settings.documentLayout).toBe('column')
    expect(column?.getAttribute('aria-pressed')).toBe('true')
    page?.click()
    expect(settings.documentLayout).toBe('page')
  })

  it('offers no layout for the plain view', () => {
    const mounted = mountComponent(SnippetStatusBar, { hasPreview: true, isPlain: true })
    expect(mounted.findAll('.es-layout')).toEqual([])
  })

  it('has no view switch without a preview', () => {
    expect(mountComponent(SnippetStatusBar, {}).findAll('.es-view')).toEqual([])
  })

  it('zooms the comparison in, out and back', () => {
    const mounted = mountComponent(SnippetStatusBar, {})
    const shell = useUiStore()
    buttonNamed(mounted, 'Zoom in').click()
    expect(shell.diffZoom).toBeGreaterThan(1)
    buttonNamed(mounted, 'Zoom out').click()
    buttonNamed(mounted, 'Zoom out').click()
    expect(shell.diffZoom).toBeLessThan(1)
    mounted.find('button.es-level').click()
    expect(shell.diffZoom).toBe(1)
  })

  it('passes a chosen language up', () => {
    const mounted = mountComponent(SnippetStatusBar, { chosenLanguage: 'auto' })
    const select = mounted.find('select.lang-select', HTMLSelectElement)
    select.value = 'json'
    select.dispatchEvent(new Event('change'))
    expect(mounted.emissions('update:chosenLanguage')).toEqual([['json']])
  })
})
