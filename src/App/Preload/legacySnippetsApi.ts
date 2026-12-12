import type { ModuleApi } from './composePreload'

// What the legacy renderer reads off a snippet file channel.
type LegacyAnswer = Readonly<Record<string, unknown>>

export interface LegacySnippetsApi {
  readonly exportSnippets: (
    ...given: [bundle: unknown, passphrase: unknown, defaultName?: unknown]
  ) => Promise<LegacyAnswer>
  readonly importSnippets: (passphrase: unknown) => Promise<LegacyAnswer>
}

type Answer = Awaited<ReturnType<ModuleApi['exportSnippets' | 'importSnippets']>>

function legacyAnswer(answer: Answer): LegacyAnswer {
  if (answer.ok) return { ok: true, ...answer.value }
  return answer.error === 'cancelled' ? { canceled: true } : { error: answer.error }
}

// The snippet file channels still take and answer in the shapes the legacy
// store reads.
export function legacySnippetsApi(modules: ModuleApi): LegacySnippetsApi {
  return {
    exportSnippets: async (bundle, passphrase, defaultName) =>
      legacyAnswer(await modules.exportSnippets({ bundle, passphrase, defaultName })),
    importSnippets: async (passphrase) => legacyAnswer(await modules.importSnippets({ passphrase }))
  }
}
