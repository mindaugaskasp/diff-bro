import type { ModuleApi } from './composePreload'

// What the legacy renderer reads off a file or stream channel.
type LegacyAnswer = Readonly<Record<string, unknown>>
type Served = Awaited<ReturnType<ModuleApi['readComparedFile']>>

export interface LegacyComparisonApi {
  readonly openFile: (side: unknown) => Promise<LegacyAnswer | null>
  readonly readClipboardFiles: () => Promise<(LegacyAnswer | null)[]>
  readonly readFile: (path: unknown, reading?: LegacyAnswer) => Promise<LegacyAnswer | null>
  readonly exportDiffFile: (asked: unknown) => Promise<LegacyAnswer>
  readonly streamOpen: (leftPath: unknown, rightPath: unknown) => Promise<LegacyAnswer>
  readonly streamLines: (asked: unknown) => Promise<LegacyAnswer>
  readonly streamClose: (token: unknown) => Promise<LegacyAnswer>
}

// The file, a refusal as `{ error, … }`, or null for a load the person
// declined.
function legacyServed(served: Served): LegacyAnswer | null {
  if (served.ok) return served.value
  const { code, ...known } = served.error
  return { error: code, ...known }
}

const fieldsOf = (asked: unknown): LegacyAnswer =>
  typeof asked === 'object' && asked !== null ? { ...asked } : {}

type Files = Pick<
  LegacyComparisonApi,
  'openFile' | 'readClipboardFiles' | 'readFile' | 'exportDiffFile'
>
type Streams = Omit<LegacyComparisonApi, keyof Files>

function fileApi(modules: ModuleApi): Files {
  return {
    openFile: async (side) => legacyServed(await modules.pickComparedFile({ side })),
    readClipboardFiles: async (): Promise<(LegacyAnswer | null)[]> => {
      const copied = await modules.clipboardFiles({})
      return copied.ok ? copied.value.map(legacyServed) : []
    },
    readFile: async (path, reading) =>
      legacyServed(await modules.readComparedFile({ path, isQuiet: Boolean(reading?.['quiet']) })),
    exportDiffFile: async (asked): Promise<LegacyAnswer> => {
      const written = await modules.exportText(fieldsOf(asked))
      if (written.ok) return { ok: true, path: written.value.path }
      return written.error === 'cancelled' ? { canceled: true } : { error: written.error }
    }
  }
}

function streamApi(modules: ModuleApi): Streams {
  return {
    streamOpen: async (leftPath, rightPath): Promise<LegacyAnswer> => {
      const opened = await modules.openStream({ leftPath, rightPath })
      if (!opened.ok) return { error: opened.error }
      const { isApproximate, isTruncated, ...kept } = opened.value
      return { ...kept, approximate: isApproximate, truncated: isTruncated }
    },
    streamLines: async (asked): Promise<LegacyAnswer> => {
      const read = await modules.streamedLines(fieldsOf(asked))
      return read.ok ? { lines: read.value } : { error: read.error }
    },
    streamClose: async (token): Promise<LegacyAnswer> => {
      await modules.closeStream({ token })
      return { ok: true }
    }
  }
}

// The file and stream channels still take and answer in the shapes the
// legacy renderer reads.
export function legacyComparisonApi(modules: ModuleApi): LegacyComparisonApi {
  return { ...fileApi(modules), ...streamApi(modules) }
}
