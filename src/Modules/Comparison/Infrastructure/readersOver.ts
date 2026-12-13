import { stat } from 'node:fs/promises'
import type { Readers } from '../Application/Ports/Readers'
import { diffDigests } from '../Domain/Alignment/diffDigests'
import type { ComparisonPorts } from './ComparisonPorts'
import { decodeText } from './decodeText'
import { indexedLines } from './indexedLines'
import { indexFile } from './indexFile'

export function readersOver({ workbookSheets }: ComparisonPorts): Readers {
  return {
    decodeText,
    workbookSheets,
    indexFile: (path) => indexFile(path),
    indexedLines,
    diffDigests: (left, right) => diffDigests(left, right),
    stampOf: async (path): Promise<string> => {
      const { size, mtimeMs } = await stat(path)
      return `${size.toString()} ${mtimeMs.toString()}`
    }
  }
}
