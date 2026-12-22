import { t } from '../../../../Shared/Ui/Locale/t'
import { applyUnifiedDiff } from '../../Domain/Patch/applyUnifiedDiff'
import type { ComparisonSelf } from '../ComparisonStore/ComparisonStore'
import type { ComparisonStorePorts } from '../ComparisonStore/ComparisonStorePorts'
import type { LoadedSide } from '../ComparisonStore/LoadedSide'
import type { OutletActions } from '../ComparisonStore/OutletActions'

type Patching = Pick<OutletActions, 'patchedSides'>
type TextFile = LoadedSide & { readonly content: string }

async function pickedText(ports: ComparisonStorePorts, kind: string): Promise<TextFile | null> {
  const file = await ports.files.pick(kind)
  const content: unknown = file?.content
  if (!file || file.error !== undefined || typeof content !== 'string') return null
  return { ...file, content }
}

// The file to patch and the patch, or null where either pick came to
// nothing.
async function pickedPair(ports: ComparisonStorePorts): Promise<[TextFile, TextFile] | null> {
  const original = await pickedText(ports, 'base')
  const patch = original && (await pickedText(ports, 'patch'))
  return original && patch ? [original, patch] : null
}

export function patchActions(ports: ComparisonStorePorts): Patching & ThisType<ComparisonSelf> {
  return {
    // A patch applied to a chosen file, handed back as the file and what
    // the patch makes of it, so the change is shown and not only written.
    async patchedSides(): Promise<{ left: LoadedSide; right: LoadedSide } | null> {
      const [original, patch] = (await pickedPair(ports)) ?? []
      if (!original || !patch) return null
      const applied = applyUnifiedDiff(original.content, patch.content)
      if (!applied.ok) {
        this.showNotice(t('diffNotices.notAUnifiedDiff', { name: patch.name }))
        return null
      }
      const { output, rejected } = applied.value
      if (rejected.length > 0)
        this.showNotice(t('diffNotices.hunksSkipped', { n: rejected.length }))
      return {
        left: { path: original.path, name: original.name, content: original.content },
        right: { path: null, name: `${original.name} (patched)`, content: output }
      }
    }
  }
}
