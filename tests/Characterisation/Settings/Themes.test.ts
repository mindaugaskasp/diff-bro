import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  DEFAULT_THEME,
  SYSTEM_THEME,
  SYSTEM_TILE,
  THEMES,
  applyTheme,
  isDarkTheme,
  isValidTheme,
  normalizeTheme,
  resolveTheme,
  themeForDay
} from './rulesSubject'

const DARK_GROUNDS = [
  'dark',
  'neon',
  'nord',
  'dim',
  'beacon',
  'nyan',
  'matrix',
  'volcano',
  'amber',
  'tide',
  'ember',
  'graphite'
]
const LIGHT_GROUNDS = [
  'light',
  'solar',
  'contrast',
  'sepia',
  'meridian',
  'linen',
  'bloom',
  'vector'
]

describe('the themes on offer', () => {
  it('are twenty, Light first, each under its own name', () => {
    expect(THEMES.map((theme) => theme.id)).toEqual([
      'light',
      'dark',
      'solar',
      'neon',
      'contrast',
      'nord',
      'sepia',
      'dim',
      'beacon',
      'meridian',
      'linen',
      'bloom',
      'nyan',
      'matrix',
      'volcano',
      'amber',
      'tide',
      'ember',
      'graphite',
      'vector'
    ])
    expect(THEMES.map((theme) => theme.label.toLowerCase())).toEqual(
      THEMES.map((theme) => theme.id)
    )
  })

  it('each say whether their ground is dark, which is what the editor and diagrams follow', () => {
    expect(THEMES.filter((theme) => theme.dark).map((theme) => theme.id)).toEqual(DARK_GROUNDS)
    expect(DARK_GROUNDS.map((id) => isDarkTheme(id))).toEqual(DARK_GROUNDS.map(() => true))
    expect(LIGHT_GROUNDS.map((id) => isDarkTheme(id))).toEqual(LIGHT_GROUNDS.map(() => false))
    expect([isDarkTheme('nope'), isDarkTheme(SYSTEM_THEME), isDarkTheme(null)]).toEqual([
      false,
      false,
      false
    ])
  })

  it('each have the four colours of their chip in the picker', () => {
    for (const theme of THEMES) {
      expect(Object.keys(theme.swatch)).toEqual(['bg', 'accent', 'add', 'del'])
      for (const colour of Object.values(theme.swatch)) expect(colour).toMatch(/^#[0-9a-f]{6}$/)
    }
  })

  it('are joined in the picker by System, which is no palette of its own', () => {
    expect([SYSTEM_THEME, DEFAULT_THEME, SYSTEM_TILE.id, SYSTEM_TILE.label]).toEqual([
      'system',
      'system',
      'system',
      'System'
    ])
    expect(THEMES.some((theme) => theme.id === SYSTEM_THEME)).toBe(false)
    expect(SYSTEM_TILE.swatch.bg).toBe('linear-gradient(90deg, #ffffff 50%, #161b22 50%)')
    expect([SYSTEM_TILE.swatch.accent, SYSTEM_TILE.swatch.add, SYSTEM_TILE.swatch.del]).toEqual([
      '#0969da',
      '#3fb950',
      '#f85149'
    ])
  })
})

describe('the name of a theme, as it was stored', () => {
  it('is a theme where it is one of the twenty, and System is none of them', () => {
    expect([
      isValidTheme('contrast'),
      isValidTheme('midnight'),
      isValidTheme('system'),
      isValidTheme(undefined)
    ]).toEqual([true, false, false, false])
  })

  it('is kept where it is known, and is System where it is not', () => {
    expect(
      ['solar', 'system', 'midnight', undefined, null, 7].map((id) => normalizeTheme(id))
    ).toEqual(['solar', 'system', 'system', 'system', 'system', 'system'])
  })

  it('is, for System, the ground the system asks for, and itself otherwise', () => {
    expect([
      resolveTheme('system', true),
      resolveTheme('system', false),
      resolveTheme('neon', false),
      resolveTheme('solar', true)
    ]).toEqual(['dark', 'light', 'neon', 'solar'])
  })
})

describe('the theme of the day', () => {
  it('is one theme from midnight to midnight', () => {
    expect(themeForDay(new Date(2026, 6, 23))).toBe(themeForDay(new Date(2026, 6, 23, 18, 30)))
    expect(isValidTheme(themeForDay())).toBe(true)
  })

  it('is fixed for a date, whatever the machine', () => {
    expect([
      themeForDay(new Date(2026, 6, 23)),
      themeForDay(new Date(2026, 6, 24)),
      themeForDay(new Date(2026, 7, 23)),
      themeForDay(new Date(2027, 6, 23))
    ]).toEqual(['amber', 'tide', 'sepia', 'sepia'])
  })

  it('goes round every theme in time', () => {
    const seen = new Set<string>()
    for (let day = 0; day < 365; day++) seen.add(themeForDay(new Date(2026, 0, 1 + day)))
    expect([...seen].toSorted()).toEqual(THEMES.map((theme) => theme.id).toSorted())
  })
})

describe('the theme in use', () => {
  it('is stamped on the document', () => {
    applyTheme('nord')
    expect(document.documentElement.dataset['theme']).toBe('nord')
    applyTheme('light')
    expect(document.documentElement.dataset['theme']).toBe('light')
  })
})

describe('the stylesheet of the themes', () => {
  const css = readFileSync(join(process.cwd(), 'src/Shared/Ui/GlobalStyles/themes.css'), 'utf8')
  const schemeOf = (id: string): string | undefined => {
    const selector = id === 'light' ? ':root \\{' : `:root\\[data-theme='${id}'\\] \\{`
    const block = new RegExp(`${selector}([^}]*)\\}`).exec(css)
    return /color-scheme:\s*(light|dark)/.exec(block?.[1] ?? '')?.[1]
  }

  it('declares for each theme the colour scheme its ground is', () => {
    expect(THEMES.map((theme) => [theme.id, schemeOf(theme.id)])).toEqual(
      THEMES.map((theme) => [theme.id, theme.dark ? 'dark' : 'light'])
    )
  })
})
