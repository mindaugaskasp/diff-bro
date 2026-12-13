import { err } from '../../../../Shared/Kernel/err'
import { ok } from '../../../../Shared/Kernel/ok'
import type { Result } from '../../../../Shared/Kernel/Result'
import { type PatchHunk, patchHunks } from './patchHunks'
import { spliceLines } from './spliceLines'
import { splitDiffLines } from './splitDiffLines'

export interface AppliedPatch {
  readonly output: string
  // The hunks that did not match the text, by position.
  readonly rejected: number[]
}

interface Matched {
  readonly replacement: string[]
  // How many lines of the text the hunk stands for.
  readonly count: number
}

// A hunk against the text at one place: null unless every kept and
// removed line is there, exactly.
function matchedHunk(
  ...[lines, hunk, start]: [readonly string[], PatchHunk, number]
): Matched | null {
  const replacement: string[] = []
  let count = 0
  for (const line of hunk.lines) {
    const [sign, text] = [line.charAt(0), line.slice(1)]
    const isInText = sign !== '+'
    if (isInText && lines[start + count] !== text) return null
    if (sign !== '-') replacement.push(text)
    count += Number(isInText)
  }
  return { replacement, count }
}

// The text ends the way it ended before; what is added to an empty file
// ends in a newline, which a patch has no way to say.
function endedLike(original: string, output: string): string {
  const hasEnding = original.endsWith('\n') || original === ''
  return hasEnding && output !== '' ? `${output}\n` : output
}

// A unified diff applied to a text. A hunk whose kept or removed lines do
// not match is rejected and the rest still apply: never a wrong text in
// silence.
export function applyUnifiedDiff(
  original: string,
  patch: string
): Result<AppliedPatch, 'not-a-unified-diff'> {
  const hunks = patchHunks(patch)
  if (hunks.length === 0) return err('not-a-unified-diff')
  const lines = splitDiffLines(original)
  const rejected: number[] = []
  let offset = 0
  for (const [index, hunk] of hunks.entries()) {
    const start = Math.max(0, hunk.oldStart - 1 + offset)
    const matched = matchedHunk(lines, hunk, start)
    if (matched) spliceLines(lines, { start, count: matched.count }, matched.replacement)
    else rejected.push(index)
    offset += matched ? matched.replacement.length - matched.count : 0
  }
  return ok({ output: endedLike(original, lines.join('\n')), rejected })
}
