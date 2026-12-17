import { t } from '../../../Shared/Ui/Locale/t'
import { useUiStore } from '../Window/useUiStore'
import { fieldOf } from '../WindowApi/fieldOf'

export async function exportSnippetFile(file: {
  readonly name: string
  readonly content: string
}): Promise<unknown> {
  const answer = await window.api.exportDiffFile({
    text: file.content,
    name: file.name,
    format: 'text'
  })
  if (fieldOf(answer, 'error') === 'not-written')
    useUiStore().showSidebarNotice(t('exportNotices.notWritten'))
  return answer
}
