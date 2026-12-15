import type { ModuleApi } from '../composePreload'

type LegacyAnswer = Readonly<Record<string, unknown>>

export interface LegacyQuickLookApi {
  readonly quickLookToggle: () => Promise<void>
  readonly quickLookSetShortcut: (accelerator: unknown) => Promise<LegacyAnswer>
  readonly quickLookHide: () => Promise<void>
  readonly quickLookOpen: (chosen: unknown) => Promise<void>
  readonly quickLookFit: (size: {
    readonly width: number
    readonly height: number
  }) => Promise<void>
  readonly quickLookPointer: (pointed: { readonly isOverCard: boolean }) => Promise<void>
}

// The launcher's channels under the names and shapes the legacy settings and
// the launcher still use. Each goes when its caller converts.
export function legacyQuickLookApi(modules: ModuleApi): LegacyQuickLookApi {
  return {
    quickLookToggle: async (): Promise<void> => {
      await modules.quickLookToggle({})
    },
    quickLookSetShortcut: async (accelerator): Promise<LegacyAnswer> => {
      const answer = await modules.quickLookSetShortcut(accelerator)
      return answer.ok ? { ok: true } : answer
    },
    quickLookHide: async (): Promise<void> => {
      await modules.quickLookHide({})
    },
    quickLookOpen: async (chosen): Promise<void> => {
      await modules.quickLookOpen(chosen)
    },
    quickLookFit: async (size): Promise<void> => {
      await modules.quickLookFit(size)
    },
    quickLookPointer: async (pointed): Promise<void> => {
      await modules.quickLookPointer(pointed)
    }
  }
}
