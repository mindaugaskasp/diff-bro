import { t } from '../../../../Shared/Ui/Locale/t'
import { useDiffStore } from '../../Comparison/useDiffStore'
import { useSettingsStore } from '../../Settings/useSettingsStore'

// A snippet over the size limit is refused with a notice that says so.
export function hasRefusedOversize(text: string): boolean {
  const settings = useSettingsStore()
  const bytes = new TextEncoder().encode(text).length
  if (bytes <= settings.maxSnippetSizeBytes) return false
  useDiffStore().showNotice(
    t('snippetDocument.tooLarge', {
      size: (bytes / 1024).toFixed(0),
      limit: settings.maxSnippetSizeKb
    })
  )
  return true
}
