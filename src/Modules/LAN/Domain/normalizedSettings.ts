import { defaultSettings } from './defaultSettings'
import type { LanSettings } from './LanSettings'

const NAME_MAX = 64

function fieldOf(saved: unknown, name: string): unknown {
  return typeof saved === 'object' && saved !== null ? Reflect.get(saved, name) : undefined
}

const isOnOr = (given: unknown, isOnOtherwise: boolean): boolean =>
  typeof given === 'boolean' ? given : isOnOtherwise

function nameOr(given: unknown, fallback: string): string {
  const name = typeof given === 'string' ? Array.from(given.trim()).slice(0, NAME_MAX).join('') : ''
  return name === '' ? fallback : name
}

function silenceOf(given: unknown): number {
  return typeof given === 'number' && Number.isSafeInteger(given) && given > 0 ? given : 0
}

// What a settings file holds, under the names it has always had, read as
// settings whatever it holds: each field is taken only when it is of its kind.
export function normalizedSettings(saved: unknown, computerName: unknown): LanSettings {
  const fallback = defaultSettings(computerName)
  return {
    isEnabled: isOnOr(fieldOf(saved, 'enabled'), fallback.isEnabled),
    isVisible: isOnOr(fieldOf(saved, 'visible'), fallback.isVisible),
    hasPopups: isOnOr(fieldOf(saved, 'popups'), fallback.hasPopups),
    silencedUntil: silenceOf(fieldOf(saved, 'silencedUntil')),
    name: nameOr(fieldOf(saved, 'name'), fallback.name)
  }
}
