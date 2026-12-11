import { describe, expect, it } from 'vitest'
import { allMessages } from '../../../src/Shared/I18n/allMessages'
import { type Translate, createTranslator } from '../../../src/Shared/I18n/createTranslator'
import { DEFAULT_LOCALE } from '../../../src/Shared/I18n/defaultLocale'
import en from '../../../src/Shared/I18n/en.json'
import { isLocale } from '../../../src/Shared/I18n/isLocale'
import { LOCALES } from '../../../src/Shared/I18n/locales'
import { normalizeLocale } from '../../../src/Shared/I18n/normalizeLocale'
import { preferredLocale } from '../../../src/Shared/I18n/preferredLocale'

const FIXTURE = {
  en: {
    greeting: 'Hello {name}',
    files: 'no files | one file | {n} files',
    nested: { deep: 'Found it' }
  },
  'en-XA': { nested: { deep: '[Ƒōūńđ ĩţ]' } }
}

type Leaf = readonly [key: string, message: unknown]

function leavesOf(tree: object, path: readonly string[] = []): Leaf[] {
  return Object.entries(tree).flatMap(([name, node]: [string, unknown]): Leaf[] =>
    typeof node === 'object' && node !== null
      ? leavesOf(node, [...path, name])
      : [[[...path, name].join('.'), node]]
  )
}

function compileFailure(t: Translate, key: string): string | null {
  try {
    t(key)
    return null
  } catch (fault) {
    return `${key}: ${String(fault).split('\n').at(0) ?? ''}`
  }
}

const textOf = (message: unknown): string => (typeof message === 'string' ? message : '')

describe('normalizeLocale', () => {
  it('keeps a locale the catalogue ships', () => {
    for (const { id } of LOCALES) expect(normalizeLocale(id)).toBe(id)
  })

  // The value arrives from settings.json, which a user can edit by hand. It
  // selects a key in a bundled object and must never pass an unknown one through.
  it.each(['fr', 'en-GB', '', '../en', null, undefined, 42, {}])(
    'falls back to English for %j',
    (unshipped) => {
      expect(normalizeLocale(unshipped)).toBe(DEFAULT_LOCALE)
    }
  )

  it('does not treat an inherited Object property as a locale', () => {
    expect(isLocale('constructor')).toBe(false)
    expect(isLocale('toString')).toBe(false)
    expect(normalizeLocale('constructor')).toBe(DEFAULT_LOCALE)
  })
})

// Both processes answer "which locale do we start in?" the same way. The system
// tag is a full BCP-47 tag and almost never a locale that ships verbatim.
describe('preferredLocale', () => {
  it('prefers what the user chose', () => {
    expect(preferredLocale('en', 'lt-LT')).toBe('en')
    expect(preferredLocale('en-XA', 'en')).toBe('en-XA')
  })

  it('falls back to the system tag when nothing is chosen', () => {
    expect(preferredLocale(undefined, 'en-XA')).toBe('en-XA')
    expect(preferredLocale(null, 'en')).toBe('en')
  })

  it('falls back to English when neither is one that ships', () => {
    expect(preferredLocale('kl', 'kl-GL')).toBe(DEFAULT_LOCALE)
    expect(preferredLocale(undefined, 'en-GB')).toBe(DEFAULT_LOCALE)
    expect(preferredLocale(undefined, undefined)).toBe(DEFAULT_LOCALE)
  })
})

describe('createTranslator', () => {
  it('interpolates named arguments', () => {
    expect(createTranslator('en', FIXTURE)('greeting', { name: 'Ada' })).toBe('Hello Ada')
  })

  it('resolves a dotted path into a nested group', () => {
    expect(createTranslator('en', FIXTURE)('nested.deep')).toBe('Found it')
  })

  // English only. vue-i18n ships no CLDR data: its default rule is
  // `n ? min(n, 2) : 0`, so a locale with more forms must bring its own rules.
  it('selects the plural form for a count', () => {
    const t = createTranslator('en', FIXTURE)
    expect(t('files', 0)).toBe('no files')
    expect(t('files', 1)).toBe('one file')
    expect(t('files', 7)).toBe('7 files')
  })

  it('falls back to English for a key a locale has not translated', () => {
    const t = createTranslator('en-XA', FIXTURE)
    expect(t('nested.deep')).toBe('[Ƒōūńđ ĩţ]')
    expect(t('greeting', { name: 'Ada' })).toBe('Hello Ada')
  })

  // The pseudolocale run depends on this: an id is visibly not a translation.
  it('returns the key id when nothing resolves', () => {
    expect(createTranslator('en', FIXTURE)('no.such.key')).toBe('no.such.key')
  })

  // nested.deep is in both fixtures, so an unknown locale left in place and
  // resolved by fallback would give the en-XA string.
  it('normalizes the locale it is handed', () => {
    expect(createTranslator('fr', FIXTURE)('nested.deep')).toBe('Found it')
    expect(createTranslator('toString', FIXTURE)('nested.deep')).toBe('Found it')
  })

  it('reads the shipped catalogue when no messages are supplied', () => {
    expect(createTranslator('en')('common.cancel')).toBe('Cancel')
  })
})

// What stops a half-finished extraction shipping: an empty string renders as
// nothing at all and looks like a layout bug, not a missing translation.
describe('en.json', () => {
  it('has no empty or whitespace-only message', () => {
    expect(leavesOf(en).filter(([, message]) => textOf(message).trim() === '')).toEqual([])
  })

  // The extractor captured template text verbatim, so a wrapped line arrived
  // with its source indentation, which breaks every text match against it.
  it('carries no source indentation', () => {
    const wrapped = leavesOf(en).filter(([, message]) => /\n\s{2,}|\s{3,}/.test(textOf(message)))
    expect(wrapped.map(([key]) => key)).toEqual([])
  })

  it('has no message left as a bare key id', () => {
    expect(leavesOf(en).filter(([key, message]) => message === key)).toEqual([])
  })

  it('is exposed as the English messages', () => {
    expect(allMessages()[DEFAULT_LOCALE]).toBe(en)
  })

  // vue-i18n compiles each message on first use, and one it cannot parse throws
  // during render. Two shipped that way, "name@example.com" and "//tag/@attr":
  // @ is linked-message syntax.
  it('every message in every locale compiles', () => {
    const failures = LOCALES.flatMap(({ id }) => {
      const t = createTranslator(id)
      return leavesOf(allMessages()[id]).flatMap(([key]) => compileFailure(t, key) ?? [])
    })
    expect(failures).toEqual([])
  })
})
