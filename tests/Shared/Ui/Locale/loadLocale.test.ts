import { afterEach, describe, expect, it } from 'vitest'
import { i18n } from '../../../../src/Shared/Ui/Locale/i18n'
import { loadLocale } from '../../../../src/Shared/Ui/Locale/loadLocale'
import { setLocale } from '../../../../src/Shared/Ui/Locale/setLocale'
import { t } from '../../../../src/Shared/Ui/Locale/t'

describe('the messages a window holds', () => {
  afterEach(() => {
    setLocale('en')
  })

  it('are English alone until another locale is asked for', async () => {
    expect(i18n.global.availableLocales).toEqual(['en'])
    await loadLocale('en')
    await loadLocale('fr')
    expect(i18n.global.availableLocales).toEqual(['en'])
  })

  it('speak English in a chosen locale until its own messages land', async () => {
    setLocale('en-XA')
    expect(t('common.cancel')).toBe('Cancel')
    await loadLocale('en-XA')
    expect(t('common.cancel')).toMatch(/^\[.*\]$/u)
  })

  it('gain a locale once', async () => {
    await loadLocale('en-XA')
    const loaded = i18n.global.getLocaleMessage('en-XA')
    await loadLocale('en-XA')
    expect(i18n.global.getLocaleMessage('en-XA')).toBe(loaded)
    expect(i18n.global.availableLocales).toEqual(['en', 'en-XA'])
  })
})
