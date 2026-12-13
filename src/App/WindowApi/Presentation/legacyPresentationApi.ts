import type { ModuleApi } from '../composePreload'

export interface LegacyPresentationApi {
  readonly ['isFullScreen']: () => Promise<boolean>
  readonly ['setFullScreen']: (isWanted: unknown) => Promise<boolean>
}

// Presentation mode's full screen under the names and shapes the legacy
// renderer still uses: no argument reads, a true or anything else sets.
export function legacyPresentationApi(modules: ModuleApi): LegacyPresentationApi {
  return {
    ['isFullScreen']: async (): Promise<boolean> => {
      const answer = await modules.fullScreen(undefined)
      return answer.ok && answer.value
    },
    ['setFullScreen']: async (isWanted): Promise<boolean> => {
      const answer = await modules.fullScreen(isWanted === true)
      return answer.ok && answer.value
    }
  }
}
