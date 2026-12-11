import { type CoreOptions, createCoreContext, translate } from '@intlify/core'
import { type Messages, allMessages } from './allMessages.ts'
import { DEFAULT_LOCALE } from './defaultLocale.ts'
import { hasLocale } from './hasLocale.ts'

export type Translate = (key: string, args?: Readonly<Record<string, unknown>> | number) => string

// A bare t(key, args or count) over the catalogue with no framework, so the
// main process can use it for menus and native dialogs.
export function createTranslator(locale: unknown, messages: Messages = allMessages()): Translate {
  const context = createCoreContext<string, CoreOptions, Messages, object, object, string>({
    locale: hasLocale(messages, locale) ? locale : DEFAULT_LOCALE,
    fallbackLocale: DEFAULT_LOCALE,
    messages: { ...messages },
    missingWarn: false,
    fallbackWarn: false
  })
  return (key, args) => {
    if (args === undefined) return String(translate(context, key))
    // A bare number picks the plural form; anything else is named values.
    return String(
      typeof args === 'number'
        ? translate(context, key, args)
        : translate(context, key, { ...args })
    )
  }
}
