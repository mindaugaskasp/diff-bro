import type { RunnerSettings } from './RunnerSettings'
import type { LanguageSettings } from './LanguageSettings'

function languageForm(kept: LanguageSettings): Readonly<Record<string, unknown>> {
  const { isEnabled, ...others } = kept
  return { enabled: isEnabled, ...others }
}

// The runners file under the names it has always had.
export function fileFormOf(settings: RunnerSettings): Readonly<Record<string, unknown>> {
  const { php, python, curl } = settings.languages
  return {
    languages: { php: languageForm(php), python: languageForm(python), curl: languageForm(curl) },
    confirmed: settings.isConfirmed
  }
}
