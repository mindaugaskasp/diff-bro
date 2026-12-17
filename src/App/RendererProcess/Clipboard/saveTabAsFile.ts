import { snippetFile } from '../../../Modules/Clipboard/renderer'
import { tabContents } from '../../../Modules/Tabs/renderer'
import { exportSnippetFile } from './exportSnippetFile'

// Save Snippet as File: the text the tab shows now, through main's save
// dialog. A secret or empty snippet never reaches disk.
export async function saveTabAsFile(tabId: string): Promise<unknown> {
  const tab = tabContents.of(tabId)
  if (!tab) return null
  const file = snippetFile({ ...tab, lang: tab.language })
  if ('error' in file) return file
  return exportSnippetFile(file)
}
