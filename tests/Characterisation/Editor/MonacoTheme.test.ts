import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MONACO_THEME, applyMonacoTheme } from './subject'
import { monaco, resetMonaco } from './fakeMonaco'

// What the live page works each token out to, as a browser would.
const PALETTE: Readonly<Record<string, string>> = {
  'var(--bg)': 'rgb(17, 34, 51)',
  'var(--text)': 'rgb(240, 240, 240)',
  'var(--diff-add-line)': 'color(srgb 0 0.5 0)'
}

function resolvedStyle(element: Element): CSSStyleDeclaration {
  const style = document.createElement('i').style
  const asked = element instanceof HTMLElement ? element.style.color : ''
  style.color = PALETTE[asked] ?? ''
  return style
}

const definedColors = (): unknown => {
  const defined = monaco.definedThemes.at(-1)?.theme
  return typeof defined === 'object' && defined !== null ? Reflect.get(defined, 'colors') : null
}

beforeEach(() => {
  resetMonaco()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('the editor’s theme', () => {
  it('goes by one name', () => {
    expect(MONACO_THEME).toBe('diffbro')
  })

  it('is defined over the dark stock theme for a dark theme, and set', () => {
    applyMonacoTheme('dark')
    expect(monaco.definedThemes).toEqual([
      { name: 'diffbro', theme: { base: 'vs-dark', inherit: true, rules: [], colors: {} } }
    ])
    expect(monaco.shownThemes).toEqual(['diffbro'])
  })

  it('is defined over the light stock theme for a light or unknown one', () => {
    applyMonacoTheme('light')
    applyMonacoTheme('no-such-theme')
    expect(monaco.definedThemes.map((defined) => defined.theme)).toMatchObject([
      { base: 'vs' },
      { base: 'vs' }
    ])
  })

  it('takes its colours from what the live page works each token out to', () => {
    vi.spyOn(globalThis, 'getComputedStyle').mockImplementation(resolvedStyle)
    applyMonacoTheme('dark')
    expect(definedColors()).toEqual({
      'editor.background': '#112233',
      'editorGutter.background': '#112233',
      'editor.foreground': '#f0f0f0',
      'editorLineNumber.activeForeground': '#f0f0f0',
      'editorCursor.foreground': '#f0f0f0',
      'diffEditor.insertedLineBackground': '#008000',
      'diffEditorGutter.insertedLineBackground': '#008000'
    })
  })

  it('leaves no probe behind in the page', () => {
    const before = document.body.childElementCount
    applyMonacoTheme('dark')
    expect(document.body.childElementCount).toBe(before)
  })

  it('falls back to the stock theme when Monaco refuses the palette', () => {
    monaco.isRefusingThemes = true
    applyMonacoTheme('dark')
    applyMonacoTheme('light')
    expect(monaco.definedThemes).toEqual([])
    expect(monaco.shownThemes).toEqual(['vs-dark', 'vs'])
  })
})
