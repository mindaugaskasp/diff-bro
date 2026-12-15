import { describe, expect, it, vi } from 'vitest'
import { MAIN_LOCALE } from '../../../../src/App/MainProcess/Locale/mainLocale'
import { t } from '../../../../src/App/MainProcess/Locale/t'

vi.mock('electron', () => ({ app: { ['getLocale']: (): string => 'en-US' } }))

describe('the language main speaks', () => {
  it('starts in the system\u2019s where none was chosen, and changes when set', () => {
    expect(MAIN_LOCALE.chosen(undefined)).toBe('en')
    MAIN_LOCALE.set('en-XA')
    expect(t('menu.edit.title')).not.toBe('Edit')
    MAIN_LOCALE.set('nope')
    expect(t('menu.edit.title')).toBe('Edit')
  })
})
