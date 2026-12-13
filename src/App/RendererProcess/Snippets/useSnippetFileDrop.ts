import { openedFileDraft } from './openedFileDraft'
import { useFileTextDrop } from '../Drop/useFileTextDrop'

// A file dropped on an open snippet opens beside it, never over it.
export function useSnippetFileDrop({
  openSnippet
}: {
  readonly openSnippet: (draft: ReturnType<typeof openedFileDraft>, title: string) => void
}): ReturnType<typeof useFileTextDrop> {
  return useFileTextDrop((content, name, path) => {
    openSnippet(openedFileDraft({ content, name: name ?? '', path: path ?? '' }), name ?? '')
  })
}
