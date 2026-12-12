import type { ModuleApi } from './composePreload'

type LegacyAnswer = Readonly<Record<string, unknown>>

export interface LegacyMergeApi {
  readonly writeMerged: (text: unknown) => Promise<LegacyAnswer>
  readonly cancelMerge: () => Promise<LegacyAnswer>
  readonly conflictList: () => Promise<unknown>
  readonly takeConflictSide: (index: unknown, side: unknown) => Promise<LegacyAnswer>
  readonly openConflict: (index: unknown) => Promise<LegacyAnswer>
  readonly endMergeWalk: () => Promise<void>
  readonly gitToolStatus: () => Promise<LegacyAnswer>
  readonly gitToolRegister: () => Promise<LegacyAnswer>
  readonly gitToolUnregister: () => Promise<LegacyAnswer>
}

type Merging = Pick<LegacyMergeApi, 'writeMerged' | 'cancelMerge' | 'conflictList'> &
  Pick<LegacyMergeApi, 'takeConflictSide' | 'openConflict' | 'endMergeWalk'>
type Registering = Omit<LegacyMergeApi, keyof Merging>

function mergingApi(modules: ModuleApi): Merging {
  return {
    writeMerged: async (text): Promise<LegacyAnswer> => {
      const answer = await modules.saveMerge({ text })
      return answer.ok ? { ok: true, ...answer.value } : { ok: false, error: answer.error }
    },
    cancelMerge: async (): Promise<LegacyAnswer> => ({ ok: (await modules.cancelMerge({})).ok }),
    conflictList: async (): Promise<unknown> => {
      const answer = await modules.conflictRows({})
      return answer.ok ? answer.value : []
    },
    takeConflictSide: async (index, side): Promise<LegacyAnswer> => {
      const answer = await modules.takeConflictSide({ index, side })
      return answer.ok
        ? { ok: true, wasCurrent: answer.value.isCurrent }
        : { ok: false, error: answer.error, wasCurrent: false }
    },
    openConflict: async (index): Promise<LegacyAnswer> => {
      const answer = await modules.openConflict({ index })
      return answer.ok ? { ok: true, ...answer.value } : { ok: false, error: answer.error }
    },
    endMergeWalk: async (): Promise<void> => {
      await modules.endMergeWalk({})
    }
  }
}

function registeringApi(modules: ModuleApi): Registering {
  return {
    gitToolStatus: async (): Promise<LegacyAnswer> => {
      const answer = await modules.gitToolStatus({})
      if (!answer.ok) return {}
      const { isAvailable, isRegistered, target } = answer.value
      return { available: isAvailable, registered: isRegistered, target }
    },
    gitToolRegister: async (): Promise<LegacyAnswer> => {
      const answer = await modules.registerGitTool({})
      if (answer.ok) return { ok: true }
      return answer.error === 'cancelled' ? { canceled: true } : { ok: false, error: answer.error }
    },
    gitToolUnregister: async (): Promise<LegacyAnswer> => {
      const answer = await modules.unregisterGitTool({})
      return answer.ok ? { ok: true } : { ok: false, error: answer.error }
    }
  }
}

// Merge's channels under the names and shapes the legacy merge view and the
// settings page still call. It goes when they convert.
export function legacyMergeApi(modules: ModuleApi): LegacyMergeApi {
  return { ...mergingApi(modules), ...registeringApi(modules) }
}
