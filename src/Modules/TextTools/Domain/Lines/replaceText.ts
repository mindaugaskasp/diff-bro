import { faultMessage } from '../../../../Shared/Kernel/faultMessage'

export type FindMode = 'text' | 'word' | 'regex'

export interface Replacement {
  readonly text: string
  readonly find: string
  readonly replace: string
  readonly mode: FindMode
  readonly isCaseInsensitive: boolean
}

export type ReplacedText =
  { readonly output: string; readonly count: number } | { readonly error: string }

const SPECIAL = /[.*+?^${}()|[\]\\]/g

function patternOf(request: Replacement): RegExp {
  const flags = request.isCaseInsensitive ? 'gi' : 'g'
  if (request.mode === 'regex') return new RegExp(request.find, flags)
  const literal = request.find.replaceAll(SPECIAL, String.raw`\$&`)
  return new RegExp(request.mode === 'word' ? String.raw`\b${literal}\b` : literal, flags)
}

function replacedBy(pattern: RegExp, request: Replacement): ReplacedText {
  const count = request.text.match(pattern)?.length ?? 0
  // A literal mode replaces through a function so a $ in the replacement stays
  // a $; regex mode replaces natively so $1 resolves.
  const output =
    request.mode === 'regex'
      ? request.text.replaceAll(pattern, request.replace)
      : request.text.replaceAll(pattern, () => request.replace)
  return { output, count }
}

export function replaceText(request: Replacement): ReplacedText {
  if (request.find === '') return { output: request.text, count: 0 }
  try {
    return replacedBy(patternOf(request), request)
  } catch (fault) {
    return { error: `Invalid regular expression: ${faultMessage(fault)}` }
  }
}
