import { type ComputedRef, computed } from 'vue'
import { t } from '../../../Shared/Ui/Locale/t'
import { useDiffStore } from '../Comparison/useDiffStore'
import { useSaveDiffTarget } from './useSaveDiffTarget'
import { useShareStore } from '../Sharing/useShareStore'
import { useSnippetStore } from '../Snippets/useSnippetStore'
import { useTabsStore } from '../Tabs/useTabsStore'

export interface SaveDiffForm {
  readonly name: string
  // Null keeps the diff until it is deleted.
  readonly ttlHours: number | null
  readonly tags: string[]
  // The colours of tags the registry does not know yet.
  readonly colors: Record<string, string>
}

type Target = ReturnType<typeof useSaveDiffTarget>
type Opening = ReturnType<Target['initial']>

// While sharing, then on an update, then on a save.
type LabelKeys = readonly [string, string, string]

function labelOf(isUpdate: ComputedRef<boolean>, keys: LabelKeys): ComputedRef<string> {
  const [sharing, updating, saving] = keys
  return computed(() => {
    if (useShareStore().isSavingToShare) return t(sharing)
    return t(isUpdate.value ? updating : saving)
  })
}

function dropPendingAfterSave(): void {
  const comparison = useDiffStore()
  comparison.replaceAfterSave = null
  comparison.pickAfterSave = null
}

function cancel(): void {
  useDiffStore().showSaveDialog = false
  useShareStore().isSavingToShare = false
  dropPendingAfterSave()
}

// Nothing is kept yet: the local copy and the sealed file are written
// together when the share completes, so cancelling leaves nothing behind.
function handToShare(form: SaveDiffForm): void {
  const comparison = useDiffStore()
  const share = useShareStore()
  share.isSavingToShare = false
  comparison.showSaveDialog = false
  share.beginDraft({
    name: form.name,
    ttlHours: form.ttlHours,
    snapshot: comparison.snapshot(),
    tags: form.tags
  })
}

// The tab and the entry are now the same comparison, so the tab takes the
// name just saved and links to it. A null id means the key was locked.
async function settleSave(id: string | null, form: SaveDiffForm, isPasted: boolean): Promise<void> {
  const comparison = useDiffStore()
  comparison.showSaveDialog = false
  if (id === null || id === '') {
    dropPendingAfterSave()
    comparison.showNotice(t('saveDiffDialog.keyLocked'))
    return
  }
  const tabs = useTabsStore()
  const tab = tabs.activeTab
  if (tab) {
    tab.entryId = id
    tabs.rename(tab.id, form.name)
  }
  await comparison.finishSave(isPasted, form.ttlHours)
}

// Saving from paste mode also runs the comparison, so the person lands on the diff.
async function submitTo(target: Target, form: SaveDiffForm): Promise<void> {
  const comparison = useDiffStore()
  const isPasted = comparison.mode === 'paste'
  if (form.tags.length > 0) useSnippetStore().registerTags(form.tags, form.colors)
  if (useShareStore().isSavingToShare) {
    handToShare(form)
    return
  }
  const { name, ttlHours, tags } = form
  const id = await target.commit({ name, ttlHours, snapshot: comparison.snapshot(), tags })
  await settleSave(id, form, isPasted)
}

// What the save dialog does with its form; a comparison already in the
// vault is rewritten, not saved a second time.
export function useSaveDiffSubmit(): {
  initial: () => Opening
  title: ComputedRef<string>
  submitLabel: ComputedRef<string>
  submit: (form: SaveDiffForm) => Promise<void>
  cancel: () => void
} {
  const target = useSaveDiffTarget()
  return {
    initial: target.initial,
    title: labelOf(target.isUpdate, [
      'saveDiffDialog.shareStepOne',
      'saveDiffDialog.updateDiff',
      'saveDiffDialog.saveDiff'
    ]),
    submitLabel: labelOf(target.isUpdate, [
      'saveDiffDialog.nextChooseRecipient',
      'saveDiffDialog.update',
      'saveDiffDialog.save'
    ]),
    submit: async (form) => submitTo(target, form),
    cancel
  }
}
