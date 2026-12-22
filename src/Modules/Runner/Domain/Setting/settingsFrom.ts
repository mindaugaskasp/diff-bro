import { isStopAfterMinutes } from './isStopAfterMinutes'
import type { RunnerSettings } from './RunnerSettings'
import { STOP_AFTER_MINUTES } from './stopAfterMinutes'
import type { LanguageSettings } from './LanguageSettings'

type Fields = Readonly<Record<string, unknown>>

function fieldsOf(found: unknown): Fields {
  return typeof found === 'object' && found !== null ? { ...found } : {}
}

// Never on without a path, whatever the file says.
function languageFrom(kept: Fields): LanguageSettings {
  const path = typeof kept['path'] === 'string' && kept['path'] !== '' ? kept['path'] : null
  const minutes = kept['stopAfterMinutes']
  return {
    isEnabled: kept['enabled'] === true && path !== null,
    path,
    version: typeof kept['version'] === 'string' ? kept['version'] : null,
    stopAfterMinutes: isStopAfterMinutes(minutes) ? minutes : STOP_AFTER_MINUTES.fallback
  }
}

// What a runners file adds up to. The file may have been edited by hand, so
// only the languages that can run are read out of it, each field on its own.
export function settingsFrom(raw: unknown): RunnerSettings {
  const { languages, confirmed } = fieldsOf(raw)
  const kept = fieldsOf(languages)
  return {
    languages: {
      php: languageFrom(fieldsOf(kept['php'])),
      python: languageFrom(fieldsOf(kept['python'])),
      curl: languageFrom(fieldsOf(kept['curl']))
    },
    isConfirmed: confirmed === true
  }
}
