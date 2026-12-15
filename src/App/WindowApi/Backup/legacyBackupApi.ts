import type { ModuleApi } from '../composePreload'

type Listed = Extract<Awaited<ReturnType<ModuleApi['listBackups']>>, { ok: true }>['value']
type LegacyAnswer = Readonly<Record<string, unknown>>

export interface LegacyBackupApi {
  readonly ['listBackups']: () => Promise<Listed>
  readonly restoreBackup: (name: string) => Promise<LegacyAnswer>
  readonly pruneBackups: (days: number) => Promise<LegacyAnswer>
}

const BAD_REQUEST: LegacyAnswer = { ok: false, error: 'bad-request' }

// These three still take and answer in the shapes the legacy settings pane
// uses: a request main refuses for its shape is an answer here, never a
// rejection. Each goes when that pane converts.
export function legacyBackupApi(modules: ModuleApi): LegacyBackupApi {
  return {
    ['listBackups']: async (): Promise<Listed> => {
      const answer = await modules.listBackups({})
      return answer.ok ? answer.value : []
    },
    restoreBackup: async (name): Promise<LegacyAnswer> => {
      try {
        const answer = await modules.restoreBackup({ name })
        return answer.ok ? { ok: true, ...answer.value } : answer
      } catch {
        return BAD_REQUEST
      }
    },
    pruneBackups: async (days): Promise<LegacyAnswer> => {
      // Only an age the pane offers is sent on; any other is refused here, as
      // main would refuse it.
      if (days !== 7 && days !== 14) return BAD_REQUEST
      const answer = await modules.pruneBackups({ days })
      return answer.ok ? { ok: true, ...answer.value } : BAD_REQUEST
    }
  }
}
