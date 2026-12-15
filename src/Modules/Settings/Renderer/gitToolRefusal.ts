import { t } from '../../../Shared/Ui/Locale/t'

// Keys, resolved at each use: a sentence resolved once would freeze the locale.
const NAMED: ReadonlyMap<string, string> = new Map([
  ['git-missing', 'gitToolSettings.gitMissing'],
  ['occupied', 'gitToolSettings.occupied'],
  ['git-refused', 'gitToolSettings.gitRefused']
])

// Main answers a code for the refusals it can name; anything else is the system's own message.
export function gitToolRefusal(code: string): string {
  const key = NAMED.get(code)
  if (key !== undefined) return t(key)
  return code === '' ? t('gitToolSettings.configFailed') : code
}
