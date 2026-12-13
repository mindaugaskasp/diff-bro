import { InputError } from './InputError'
import { INPUT_LIMITS } from './inputLimits'
import { utf8Length } from '../../../../Shared/Kernel/utf8Length'
import type { Vocabulary } from './Vocabulary'

type Args = Readonly<Record<string, unknown>>

export interface InputReader {
  readonly args: Args
  // Text up to a length; undefined when the argument was not given.
  readonly optionalText: (key: string, max: number) => string | undefined
  // Text that is not blank, trimmed.
  readonly requiredText: (key: string, max: number) => string
  // A body of text up to a mebibyte, kept as sent.
  readonly body: (key: string) => string
  readonly optionalTags: (key: string) => string[] | undefined
}

function argsOf(raw: unknown): Args {
  return typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? { ...raw } : {}
}

function textOf(given: unknown, key: string, max: number): string {
  if (typeof given !== 'string') throw new InputError(`${key} must be a string`)
  if (given.length > max) throw new InputError(`${key} is longer than ${String(max)} characters`)
  return given
}

function requiredOf(given: unknown, key: string, max: number): string {
  const text = textOf(given, key, max).trim()
  if (text === '') throw new InputError(`${key} is required`)
  return text
}

function bodyOf(given: unknown, key: string): string {
  if (typeof given !== 'string') throw new InputError(`${key} must be a string`)
  if (utf8Length(given) > INPUT_LIMITS.textBytes) throw new InputError(`${key} is over 1 MB`)
  return given
}

function tagsOf(given: unknown, key: string, vocabulary: Vocabulary): string[] {
  if (!Array.isArray(given)) throw new InputError(`${key} must be an array of strings`)
  if (given.length > INPUT_LIMITS.tags) {
    throw new InputError(`${key} holds more than ${String(INPUT_LIMITS.tags)}`)
  }
  const tags = given.map((tag: unknown) => requiredOf(tag, key, INPUT_LIMITS.tag))
  const deep = tags.find((tag) => vocabulary.isTagTooDeep(tag))
  if (deep === undefined) return tags
  throw new InputError(
    `${key}: "${deep}" nests deeper than ${String(vocabulary.maxTagDepth)} levels`
  )
}

// A tool's arguments, read one at a time. Anything but an object is no arguments.
export function inputReader(raw: unknown, vocabulary: Vocabulary): InputReader {
  const args = argsOf(raw)
  return {
    args,
    optionalText: (key, max) => (args[key] === undefined ? undefined : textOf(args[key], key, max)),
    requiredText: (key, max) => requiredOf(args[key], key, max),
    body: (key) => bodyOf(args[key], key),
    optionalTags: (key) =>
      args[key] === undefined ? undefined : tagsOf(args[key], key, vocabulary)
  }
}
