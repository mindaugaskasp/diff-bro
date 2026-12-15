import { afterEach, describe, expect, it } from 'vitest'
import { activeLocale } from '../../../../src/Shared/Ui/Locale/activeLocale'
import { setLocale } from '../../../../src/Shared/Ui/Locale/setLocale'
import { t } from '../../../../src/Shared/Ui/Locale/t'

describe('the renderer’s translator', () => {
  afterEach(() => {
    setLocale('en')
  })

  it('reads the shipped catalogue', () => {
    expect(t('common.cancel')).toBe('Cancel')
  })

  it('renders a missing key as its own id', () => {
    expect(t('no.such.key')).toBe('no.such.key')
  })

  it('interpolates named values', () => {
    expect(t('toolRegex.flagTip', { flag: 'g' })).toContain('g')
    expect(t('toolRegex.flagTip', { flag: 'g' })).not.toContain('{flag}')
  })

  it('picks the plural form by a count given beside the named values', () => {
    const one = t('snippetDeleteDialog.snippetCount', { n: 1 }, 1)
    const many = t('snippetDeleteDialog.snippetCount', { n: 3 }, 3)
    expect(one).toContain('1')
    expect(many).toContain('3')
    expect(many).not.toBe(one.replace('1', '3'))
  })

  it('follows a change of locale, and names the document after it', () => {
    setLocale('en-XA')
    expect(activeLocale()).toBe('en-XA')
    expect(document.documentElement.lang).toBe('en-XA')
    expect(t('common.cancel')).not.toBe('Cancel')
  })

  it('falls back to English for a locale that does not ship', () => {
    setLocale('fr')
    expect(activeLocale()).toBe('en')
    expect(t('common.cancel')).toBe('Cancel')
  })
})
