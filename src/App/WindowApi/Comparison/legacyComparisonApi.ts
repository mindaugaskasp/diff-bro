import type { ModuleApi } from '../composePreload'

// What the legacy renderer reads off a file channel.
type LegacyAnswer = Readonly<Record<string, unknown>>
type Served = Awaited<ReturnType<ModuleApi['readComparedFile']>>

export interface LegacyComparisonApi {
  readonly openFile: (side: unknown) => Promise<LegacyAnswer | null>
  readonly openFilePair: () => Promise<readonly string[]>
  readonly readClipboardFiles: () => Promise<(LegacyAnswer | null)[]>
  readonly readFile: (path: unknown, reading?: LegacyAnswer) => Promise<LegacyAnswer | null>
  readonly exportDiffFile: (asked: unknown) => Promise<LegacyAnswer>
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

// The file channels still take and answer in the shapes the legacy
// renderer reads.
export function legacyComparisonApi(modules: ModuleApi): LegacyComparisonApi {
  return {
    openFile: async (side) => legacyServed(await modules.pickComparedFile({ side })),
    openFilePair: async (): Promise<readonly string[]> => {
      const picked = await modules.pickComparedPair({})
      return picked.ok ? picked.value : []
    },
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
