import { patchFileName } from '../../../Modules/Clipboard/renderer'
import type { FilePort, OutletPort } from '../../../Modules/Comparison/renderer'
import { sideOf } from './sideOf'

export const comparisonFiles: FilePort = {
  pick: async (kind) => sideOf(await window.api.openFile(kind)),
  pickPair: async () => window.api.openFilePair(),
  read: async (path, isQuiet) => sideOf(await window.api.readFile(path, { quiet: isQuiet }))
}

export const comparisonOutlet: OutletPort = {
  copyText: async (text) => window.api.copyText(text),
  copyFile: async (name, content) => {
    const copied = await window.api.copyAsFile(name, content)
    return copied['ok'] === true && typeof copied['name'] === 'string' ? copied['name'] : null
  },
  exportText: async (asked) => {
    const answer = await window.api.exportDiffFile(asked)
    return { ok: answer?.['ok'] === true, isUnwritable: answer?.['error'] === 'not-written' }
  },
  patchFileName
}
