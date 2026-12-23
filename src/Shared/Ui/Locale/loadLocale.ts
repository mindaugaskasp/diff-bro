import { type Catalogue, i18n } from './i18n'

async function pseudoCatalogue(): Promise<Catalogue> {
  return (await import('../../I18n/en-XA.json')).default
}

const LAZY = new Map([['en-XA', pseudoCatalogue]])

// Until its messages land, a chosen locale falls back to English.
export async function loadLocale(id: string): Promise<void> {
  const load = LAZY.get(id)
  if (!load || i18n.global.availableLocales.includes(id)) return
  i18n.global.setLocaleMessage(id, await load())
}
