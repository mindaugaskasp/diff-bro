import type { Command } from './Command'
import { isPathWord } from './isPathWord'
import { isSwitch } from './isSwitch'
import { stringsOf } from './stringsOf'

type OpenWith = Extract<Command, { name: 'open-with' }>

// An OS "Open with" launch: paths and no verb. Beside the parser, never inside
// it: the parser drops one path-shaped word as the entry point, which is the
// exact slot the OS puts the file in. Decides on shape only.
export function openWithOf(argv: unknown, entryPath?: string | null): OpenWith | null {
  const words = stringsOf(argv).filter((word) => !isSwitch(word))
  const files = words.slice(1).filter((word) => word !== entryPath && word !== '.')
  if (files.length === 0) return null
  // Any bare word is a verb, so the launch is the parser's.
  if (!files.every(isPathWord)) return null
  return { name: 'open-with', files }
}
