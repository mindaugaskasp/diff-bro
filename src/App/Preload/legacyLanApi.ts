import type { ModuleApi } from './composePreload'

type Fields = Readonly<Record<string, unknown>>

// Sending is still called by the legacy Sharing renderer, which reads an
// answer as ok beside what was told, or an error. It goes when Sharing converts.
export function legacyLanApi(modules: ModuleApi): Fields {
  return {
    lanSend: async (request: unknown): Promise<Fields> => {
      const { fps, snippet, diff }: Fields =
        typeof request === 'object' && request !== null ? { ...request } : {}
      const answer = await modules.sendToPeers({ fps, snippet, diff })
      return answer.ok ? { ok: true, ...answer.value } : { error: answer.error }
    }
  }
}
