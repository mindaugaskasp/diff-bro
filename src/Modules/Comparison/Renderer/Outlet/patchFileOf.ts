import { err } from '../../../../Shared/Kernel/err'
import { ok } from '../../../../Shared/Kernel/ok'
import type { Result } from '../../../../Shared/Kernel/Result'
import { t } from '../../../../Shared/Ui/Locale/t'
import { STREAMED_LIMITS } from '../../Domain/Toolbar/streamedLimits'
import { toUnifiedDiff } from '../../Domain/Patch/toUnifiedDiff'
import type { ComparisonSelf } from '../ComparisonStore/ComparisonStore'
import type { ComparisonStorePorts } from '../ComparisonStore/ComparisonStorePorts'
import type { LoadedSide } from '../ComparisonStore/LoadedSide'

export interface PatchFile {
  readonly name: string
  readonly content: string
}

// Why there is no patch to copy, as a key, or null where there may be.
function refusalKey(self: ComparisonSelf): string | null {
  if (self.isStreamed()) return STREAMED_LIMITS.copy
  return self.comparableKind() === 'text' ? null : 'diffNotices.copyTextOnly'
}

const textOf = (file: LoadedSide): string => (typeof file.content === 'string' ? file.content : '')

// The patch between two sides, under their names, or the key of why
// there is none.
function patchBetween(left: LoadedSide, right: LoadedSide): Result<string, string> {
  const labels = { leftLabel: left.name, rightLabel: right.name }
  const patch = toUnifiedDiff(textOf(left), textOf(right), labels)
  if (!patch.ok) return err('diffNotices.tooLargeToCopy')
  return patch.value === '' ? err('diffNotices.identicalNothingToCopy') : patch
}

// The comparison as a patch file, or why it cannot be copied. The patch
// is computed afresh: what the editor draws is not one git applies.
export function patchFileOf(
  self: ComparisonSelf,
  ports: ComparisonStorePorts
): Result<PatchFile, string> {
  const { left, right } = self
  if (!left || !right) return err(t('diffNotices.loadBeforeCopying'))
  const refusal = refusalKey(self)
  if (refusal !== null) return err(t(refusal))
  const patch = patchBetween(left, right)
  if (!patch.ok) return err(t(patch.error))
  return ok({ name: ports.outlet.patchFileName(left.name), content: patch.value })
}
