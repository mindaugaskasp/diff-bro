import { dialog } from 'electron'

// A kind of file the Sharing and Snippets modules pick or save: main shows
// the dialog, a window never names a path.
interface FileKind {
  readonly title: string
  readonly filterName: string
  readonly extension: string
  // The name a save dialog starts with.
  readonly defaultName?: string
}

const filtersOf = (kind: FileKind): { name: string; extensions: string[] }[] => [
  { name: kind.filterName, extensions: [kind.extension] }
]

async function pickFile(kind: FileKind): Promise<string | null> {
  const picked = await dialog.showOpenDialog({
    title: kind.title,
    properties: ['openFile'],
    filters: filtersOf(kind)
  })
  return picked.canceled ? null : (picked.filePaths[0] ?? null)
}

async function saveFile(kind: FileKind): Promise<string | null> {
  const picked = await dialog.showSaveDialog({
    title: kind.title,
    ...(kind.defaultName === undefined ? {} : { defaultPath: kind.defaultName }),
    filters: filtersOf(kind)
  })
  return picked.canceled || !picked.filePath ? null : picked.filePath
}

// The file picked or the place chosen, or null when the dialog is closed.
export const FILE_KIND_DIALOGS = { pickFile, saveFile }
