// The patch of the current comparison as a file to copy. The snippet half of
// Copy as file, and every file name, belong to the Clipboard module.
import { toUnifiedDiff } from '../../../shared-legacy/unifiedDiff'
import { patchFileName } from '../../../Modules/Clipboard/renderer'

/**
 * The patch for the current comparison, or the reason there isn't one. Mirrors
 * the guards copyDiff already applies, so the pair cannot drift.
 * @param {object} diff the diff store
 * @returns {{ name: string, content: string } | { error: string }}
 */
export function diffPatchFile(diff) {
  if (!diff.ready) return { error: 'Load two files (or compare pasted text) before copying.' }
  if (diff.isStreamed) return { error: 'streamed' }
  if (diff.comparableKind !== 'text') {
    return { error: 'Copy as file is only available for text comparisons.' }
  }
  const res = toUnifiedDiff(diff.leftComparable.text, diff.rightComparable.text, {
    leftLabel: diff.left.name,
    rightLabel: diff.right.name
  })
  if (res.error === 'too-large') return { error: 'This diff is too large to copy.' }
  if (!res.patch) return { error: 'The two sides are identical — nothing to copy.' }
  return { name: patchFileName(diff.left.name), content: res.patch }
}
