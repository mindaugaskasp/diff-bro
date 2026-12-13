import type { ModuleApi } from '../composePreload'

type Failure = Parameters<ModuleApi['logError']>[0]
type LegacyAnswer = Readonly<Record<string, unknown>>

export interface LegacyErrorLogApi {
  readonly ['logError']: (failure: Failure) => Promise<boolean>
  readonly readLog: () => Promise<LegacyAnswer>
  readonly ['clearLog']: () => Promise<boolean>
  readonly revealLog: () => Promise<void>
  readonly ['logDirGet']: () => Promise<LegacyAnswer>
  readonly logDirChoose: () => Promise<LegacyAnswer>
  readonly logDirReset: () => Promise<LegacyAnswer>
}

type Folder = Pick<LegacyErrorLogApi, 'logDirGet' | 'logDirChoose' | 'logDirReset'>

function folderApi(modules: ModuleApi): Folder {
  return {
    ['logDirGet']: async (): Promise<LegacyAnswer> => {
      const answer = await modules.logFolder({})
      return answer.ok ? answer.value : {}
    },
    logDirChoose: async (): Promise<LegacyAnswer> => {
      const answer = await modules.chooseLogFolder({})
      return answer.ok ? { ok: true, dir: answer.value.dir } : { ok: false }
    },
    logDirReset: async (): Promise<LegacyAnswer> => {
      const answer = await modules.resetLogFolder({})
      return answer.ok ? { ok: true, dir: answer.value.dir } : { ok: false }
    }
  }
}

// The log's channels under the names and shapes the legacy log settings and
// error dialog still use. Each goes when its caller converts.
export function legacyErrorLogApi(modules: ModuleApi): LegacyErrorLogApi {
  return {
    ['logError']: async (failure): Promise<boolean> => (await modules.logError(failure)).ok,
    readLog: async (): Promise<LegacyAnswer> => {
      const answer = await modules.readLog({})
      return answer.ok ? answer.value : { path: '', content: '' }
    },
    ['clearLog']: async (): Promise<boolean> => (await modules.clearLog({})).ok,
    revealLog: async (): Promise<void> => {
      await modules.revealLog({})
    },
    ...folderApi(modules)
  }
}
