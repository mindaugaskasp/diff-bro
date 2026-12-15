import type { ModuleApi } from '../composePreload'

type FileContent = Parameters<ModuleApi['copyAsFile']>[0]['content']

type CopiedFile = { readonly ok: true; readonly name: string } | { readonly error: string }

export interface LegacyClipboardApi {
  readonly copyText: (text: string) => Promise<Readonly<Record<'ok', boolean>>>
  readonly readText: () => Promise<string>
  readonly copyAsFile: (name: string, content: FileContent) => Promise<CopiedFile>
  readonly canCopyAsFile: () => Promise<boolean>
}

const BAD_REQUEST = 'bad-request'

// These four still answer in the shapes the legacy renderer calls them by: a
// request main refuses is an answer here, never a rejection. Each goes when its
// last legacy caller converts.
export function legacyClipboardApi(modules: ModuleApi): LegacyClipboardApi {
  return {
    copyText: async (text): Promise<Readonly<Record<'ok', boolean>>> => {
      try {
        return { ok: (await modules.copyText({ text })).ok }
      } catch {
        return { ok: false }
      }
    },
    readText: async (): Promise<string> => {
      const answer = await modules.readText({})
      return answer.ok ? answer.value : ''
    },
    copyAsFile: async (name, content): Promise<CopiedFile> => {
      try {
        const answer = await modules.copyAsFile({ name, content })
        return answer.ok ? { ok: true, name: answer.value.name } : { error: answer.error }
      } catch {
        return { error: BAD_REQUEST }
      }
    },
    canCopyAsFile: async (): Promise<boolean> => {
      const answer = await modules.canCopyAsFile({})
      return answer.ok && answer.value
    }
  }
}
