import { tabContents } from '../../../Modules/Tabs/renderer'
import { snippetFile } from '../../../Modules/Clipboard/renderer'
import { isSecret } from '../../../Modules/Snippets/renderer'

/**
 * Save Snippet as File: the text the tab shows now, through main's save dialog.
 * A secret or empty snippet never reaches disk.
 * @param {string} tabId
 */
export async function saveTabAsFile(tabId) {
  const tab = tabContents.of(tabId)
  if (!tab) return null
  const file = snippetFile({ ...tab, isSecret: isSecret(tab), lang: tab.language })
  if ('error' in file) return file
  return window.api.exportDiffFile({ text: file.content, name: file.name, format: 'text' })
}
