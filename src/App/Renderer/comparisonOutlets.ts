import { patchFileName } from '../../Modules/Clipboard/renderer'
import type { FilePort, LoadedSide, OutletPort } from '../../Modules/Comparison/renderer'

type Answer = Readonly<Record<string, unknown>> | null | undefined

// What legacy main answered a read with, as a side: a file, or what it
// said in place of one.
function sideOf(answer: Answer): LoadedSide | null {
  if (!answer) return null
  const { name, path, error, message } = answer
  return {
    ...answer,
    name: typeof name === 'string' ? name : '',
    path: typeof path === 'string' ? path : null,
    error: typeof error === 'string' ? error : undefined,
    message: typeof message === 'string' ? message : undefined
  }
}

export const comparisonFiles: FilePort = {
  pick: async (kind) => sideOf(await window.api.openFile(kind)),
  read: async (path, isQuiet) => sideOf(await window.api.readFile(path, { quiet: isQuiet }))
}

export const comparisonOutlet: OutletPort = {
  copyText: async (text) => window.api.copyText(text),
  copyFile: async (name, content) => {
    const copied = await window.api.copyAsFile(name, content)
    return copied['ok'] === true && typeof copied['name'] === 'string' ? copied['name'] : null
  },
  exportText: async (asked) => ({ ok: (await window.api.exportDiffFile(asked))?.['ok'] === true }),
  patchFileName
}
