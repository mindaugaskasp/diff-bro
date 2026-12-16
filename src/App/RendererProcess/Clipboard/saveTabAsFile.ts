import { snippetFile } from '../../../Modules/Clipboard/renderer'
import { tabContents } from '../../../Modules/Tabs/renderer'
import { t } from '../../../Shared/Ui/Locale/t'
import { useUiStore } from '../Window/useUiStore'
import { fieldOf } from '../WindowApi/fieldOf'

// Save Snippet as File: the text the tab shows now, through main's save
// dialog. A secret or empty snippet never reaches disk.
export async function saveTabAsFile(tabId: string): Promise<unknown> {
  const tab = tabContents.of(tabId)
  if (!tab) return null
  const file = snippetFile({ ...tab, lang: tab.language })
  if ('error' in file) return file
  const answer = await window.api.exportDiffFile({
    text: file.content,
    name: file.name,
    format: 'text'
  })
  if (fieldOf(answer, 'error') === 'not-written')
    useUiStore().showSidebarNotice(t('exportNotices.notWritten'))
  return answer
}
