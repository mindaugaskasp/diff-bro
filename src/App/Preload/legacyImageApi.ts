import type { ModuleApi } from './composePreload'

// What the legacy renderer reads off an image channel.
type LegacyAnswer = Readonly<Record<string, unknown>>
type Shown = Awaited<ReturnType<ModuleApi['captureImage']>>

export interface LegacyImageApi {
  readonly captureDiffImage: (rect: unknown) => Promise<LegacyAnswer>
  readonly appendDiffImageSlice: (rect: unknown, reset?: unknown) => Promise<LegacyAnswer>
  readonly stitchDiffImage: () => Promise<LegacyAnswer>
  readonly copyDiffImage: () => Promise<LegacyAnswer>
  readonly saveDiffImage: (name: unknown) => Promise<LegacyAnswer>
  readonly forgetDiffImage: () => Promise<LegacyAnswer>
}

function legacyShown(shown: Shown | Awaited<ReturnType<ModuleApi['stitchImage']>>): LegacyAnswer {
  if (!shown.ok) return { error: shown.error }
  const { previewUrl, width, height } = shown.value
  return { dataUrl: previewUrl, width, height }
}

// The image channels still take and answer in the shapes the legacy
// renderer reads. No picture crosses here in either direction.
export function legacyImageApi(modules: ModuleApi): LegacyImageApi {
  return {
    captureDiffImage: async (rect) => legacyShown(await modules.captureImage({ rect })),
    appendDiffImageSlice: async (rect, reset): Promise<LegacyAnswer> => {
      const added = await modules.appendImageSlice({ rect, isFirst: Boolean(reset) })
      return added.ok ? { ok: true } : { error: added.error }
    },
    stitchDiffImage: async () => legacyShown(await modules.stitchImage({})),
    copyDiffImage: async (): Promise<LegacyAnswer> => {
      const copied = await modules.copyImage({})
      return copied.ok ? { ok: true } : { ok: false, error: copied.error }
    },
    saveDiffImage: async (name): Promise<LegacyAnswer> => {
      const saved = await modules.saveImage({ name })
      if (saved.ok) return { ok: true, path: saved.value.path }
      return saved.error === 'cancelled' ? { canceled: true } : { ok: false, error: saved.error }
    },
    forgetDiffImage: async (): Promise<LegacyAnswer> => {
      await modules.forgetImage({})
      return { ok: true }
    }
  }
}
