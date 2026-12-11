import type { ModuleApi } from './composePreload'

type Answer = Awaited<ReturnType<ModuleApi['mailHandoff']>>

// What the legacy renderer reads off a hand-off.
type LegacyHandoff = Readonly<Record<string, unknown>>

// The legacy renderer's own name for the preference.
interface LegacyRequest {
  readonly ['reveal']?: boolean | undefined
}

export interface LegacyMailApi {
  readonly mailHandoff: (
    request: Omit<Parameters<ModuleApi['mailHandoff']>[0], 'shouldReveal'> & LegacyRequest
  ) => Promise<LegacyHandoff>
  readonly emailKey: (
    request?: Omit<Parameters<ModuleApi['emailKey']>[0], 'shouldReveal'> & LegacyRequest
  ) => Promise<LegacyHandoff>
}

function legacyHandoff(answer: Answer): LegacyHandoff {
  if (!answer.ok) {
    const { code, isCopied, ...kept } = answer.error
    return { error: code, ...kept, ...(isCopied === undefined ? {} : { copied: isCopied }) }
  }
  if (answer.value.kind === 'cancelled') return { canceled: true, path: answer.value.path }
  const { path, name, isCopied, to: addressedTo } = answer.value
  return { ok: true, path, name, copied: isCopied, to: addressedTo }
}

// These two still take and answer in the shapes the legacy renderer uses; each
// goes when its last legacy caller converts.
export function legacyMailApi(modules: ModuleApi): LegacyMailApi {
  return {
    mailHandoff: async ({ reveal: shouldReveal, ...request }): Promise<LegacyHandoff> =>
      legacyHandoff(await modules.mailHandoff({ ...request, shouldReveal })),
    // A label that is not text is no label, as it always was.
    emailKey: async ({ reveal: shouldReveal, label } = {}): Promise<LegacyHandoff> =>
      legacyHandoff(
        await modules.emailKey({
          label: typeof label === 'string' ? label : undefined,
          shouldReveal
        })
      )
  }
}
