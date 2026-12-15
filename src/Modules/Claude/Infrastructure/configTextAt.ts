import { readFileSync, statSync } from 'node:fs'
import type { ConfigText } from '../Application/Ports/ClaudeApps'

// Claude Code's config carries its project history, so the cap is generous.
const MAX_CONFIG_BYTES = 8 * 1024 * 1024

function isMissing(fault: unknown): boolean {
  return typeof fault === 'object' && fault !== null && Reflect.get(fault, 'code') === 'ENOENT'
}

// A config's text, no text for a file that is not there, or unreadable: too
// large to take in whole, or not a file that can be read.
export function configTextAt(path: string): ConfigText {
  try {
    if (statSync(path).size > MAX_CONFIG_BYTES) return 'unreadable'
    return { text: readFileSync(path, 'utf8') }
  } catch (fault) {
    return isMissing(fault) ? { text: null } : 'unreadable'
  }
}
