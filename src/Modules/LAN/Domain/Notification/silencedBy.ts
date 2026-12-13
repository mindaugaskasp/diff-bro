import type { LanSettings } from '../Setting/LanSettings'
import { SILENCE_CHOICES } from './silenceChoices'

const MINUTE_MS = 60_000

// For good turns the switch off; a length of time leaves it on and waits.
export function silencedBy(settings: LanSettings, choice: unknown, now: number): LanSettings {
  if (choice === 'forever') return { ...settings, hasPopups: false, silencedUntil: 0 }
  const minutes = SILENCE_CHOICES.find((known) => known === choice)
  if (typeof minutes !== 'number') return settings
  return { ...settings, silencedUntil: now + minutes * MINUTE_MS }
}
