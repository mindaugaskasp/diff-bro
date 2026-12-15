import type { Language } from '../Language/Language'
import type { LanguageSettings, RunnerSettings } from './RunnerSettings'

export function withLanguage(
  settings: RunnerSettings,
  language: Language,
  changes: Partial<LanguageSettings>
): RunnerSettings {
  const changed = { ...settings.languages[language], ...changes }
  return { ...settings, languages: { ...settings.languages, [language]: changed } }
}
