import { ok } from '../../../../Shared/Kernel/ok'
import type { Result } from '../../../../Shared/Kernel/Result'
import { diffLines } from './diffLines'
import { unifiedHunks } from './unifiedHunks'

export interface PatchLabels {
  readonly leftLabel?: string | undefined
  readonly rightLabel?: string | undefined
}

// Two texts as a unified diff git applies cleanly, which is why it is
// computed here and not read off the editor. Empty for two sides that do
// not differ.
export function toUnifiedDiff(
  ...[leftText, rightText, labels = {}]: [string, string, PatchLabels?]
): Result<string, 'too-large'> {
  const lines = diffLines(leftText, rightText)
  if (!lines.ok) return lines
  const hunks = unifiedHunks(lines.value)
  const { leftLabel = 'original', rightLabel = 'changed' } = labels
  return ok(hunks.length === 0 ? '' : `--- ${leftLabel}\n+++ ${rightLabel}\n${hunks.join('')}`)
}
