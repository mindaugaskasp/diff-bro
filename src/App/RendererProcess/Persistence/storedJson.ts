import { storedText } from './storedText'

// What is kept under a name, parsed; the fallback for a missing, empty or
// corrupt value.
export function storedJson(name: string, fallback: unknown = {}): unknown {
  try {
    const parsed: unknown = JSON.parse(storedText(name) ?? 'null')
    return parsed ?? fallback
  } catch {
    return fallback
  }
}
