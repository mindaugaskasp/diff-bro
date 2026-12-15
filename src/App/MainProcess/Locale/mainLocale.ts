import { app } from 'electron'
import { type Translate, createTranslator } from '../../../Shared/I18n/createTranslator'
import { DEFAULT_LOCALE } from '../../../Shared/I18n/defaultLocale'
import { normalizeLocale } from '../../../Shared/I18n/normalizeLocale'
import { preferredLocale } from '../../../Shared/I18n/preferredLocale'

const held: { active: string; translate: Translate } = {
  active: DEFAULT_LOCALE,
  translate: createTranslator(DEFAULT_LOCALE)
}

// The main process's half of the catalogue: the language it speaks now.
export const MAIN_LOCALE = {
  set: (locale: unknown): void => {
    held.active = normalizeLocale(locale)
    held.translate = createTranslator(held.active)
  },
  // The language to start in: the person's choice where they made one, else
  // the system's, else English. The kept choice is handed in: the data
  // folder's dialog needs t(), so reading settings here would make the two
  // import each other.
  chosen: (chosen: unknown): string => {
    MAIN_LOCALE.set(preferredLocale(chosen, app.getLocale()))
    return held.active
  },
  translate: (key: string, args?: Readonly<Record<string, unknown>> | number): string =>
    held.translate(key, args)
}
