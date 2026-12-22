import type { Language } from '../Language/Language'
import type { RunnerSettings } from './RunnerSettings'
import type { LanguageSettings } from './LanguageSettings'

export function withLanguage(
  settings: RunnerSettings,
  language: Language,
  changes: Partial<LanguageSettings>
): RunnerSettings {
  const changed = { ...settings.languages[language], ...changes }
  return { ...settings, languages: { ...settings.languages, [language]: changed } }
}
