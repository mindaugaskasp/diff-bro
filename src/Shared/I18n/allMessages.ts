// Import attributes, and every relative specifier in this folder carries its
// extension: main's appData.js reaches it, and scripts/seed-worker.cjs loads
// that under Node's own loader with no bundler in front of it.
import type { LocaleMessage } from '@intlify/core'
import enXA from './en-XA.json' with { type: 'json' }
import en from './en.json' with { type: 'json' }

const MESSAGES = { en, 'en-XA': enXA }

export type Messages = Readonly<Record<string, LocaleMessage>>
export type LocaleId = keyof typeof MESSAGES

// Every locale's messages, keyed by locale id.
export function allMessages(): typeof MESSAGES {
  return MESSAGES
}
