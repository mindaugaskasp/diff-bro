import type { ModuleApi } from '../composePreload'

interface DemoFile {
  readonly name: string
  readonly path: null
  readonly content: string
}

export interface LegacyOnboardingApi {
  readonly demoFiles: () => Promise<DemoFile[]>
}

// The tour's sample pair as the legacy renderer reads it: the list itself.
export function legacyOnboardingApi(modules: ModuleApi): LegacyOnboardingApi {
  return {
    demoFiles: async (): Promise<DemoFile[]> => {
      const answer = await modules.demoFiles({})
      return answer.ok ? answer.value : []
    }
  }
}
