import type { Route } from '../../Shared/Ipc/route'
import type { Audience } from './Application/Ports/Audience'
import { ProgramChoiceService } from './Application/ProgramChoiceService'
import { RunRegistryService } from './Application/RunRegistryService'
import { RunService } from './Application/RunService'
import { versionIn } from './Domain/Program/versionIn'
import { choiceRoutes } from './Infrastructure/choiceRoutes'
import { DISK_FILES } from './Infrastructure/diskFiles'
import type { NativeDialogs } from './Infrastructure/NativeDialogs'
import { NODE_CHILD_PROCESSES } from './Infrastructure/nodeChildProcesses'
import { ProgramFinderGateway } from './Infrastructure/ProgramFinderGateway'
import { ProgramRunnerGateway } from './Infrastructure/ProgramRunnerGateway'
import { RunnerDialogsGateway } from './Infrastructure/RunnerDialogsGateway'
import { RunnerSettingsGateway } from './Infrastructure/RunnerSettingsGateway'
import { runRoutes } from './Infrastructure/runRoutes'
import type { Finding } from './Infrastructure/Finding'

export type { Audience } from './Application/Ports/Audience'

export interface RunnerPorts {
  readonly translate: (key: string, named?: Readonly<Record<string, string>>) => string
  // The runners file, asked each time: the profile can be moved.
  readonly settingsFile: () => string
  // Main reads the library itself, by the snippet's id.
  readonly isSecretSnippet: (snippetId: string) => boolean
  readonly native: NativeDialogs
  // The window a request came from.
  readonly audienceOf: (caller: unknown) => Audience
  readonly home: () => string
}

export interface RunnerModule {
  readonly routes: Route[]
  // For the app's quit: no program outlives it.
  readonly stopAll: () => void
}

function finderOver(runner: ProgramRunnerGateway, home: () => string): ProgramFinderGateway {
  return new ProgramFinderGateway({
    machine: (): ReturnType<Finding['machine']> => ({
      platform: process.platform,
      env: process.env,
      home: home()
    }),
    files: DISK_FILES,
    versionOf: async (exe, language): Promise<string | null> =>
      versionIn(language, await runner.versionOutput(exe))
  })
}

export function startRunner(ports: RunnerPorts): RunnerModule {
  const runner = new ProgramRunnerGateway({ ...NODE_CHILD_PROCESSES, platform: process.platform })
  const store = new RunnerSettingsGateway(ports.settingsFile)
  const asking = new RunnerDialogsGateway(ports.native, ports.translate)
  const finder = finderOver(runner, ports.home)
  const registry = new RunRegistryService((spawning) => runner.start(spawning))
  const runs = new RunService({ ...ports, store, asking }, registry)
  const choice = new ProgramChoiceService({ runner, store, finder, asking })
  return {
    routes: [...choiceRoutes(choice), ...runRoutes(runs)],
    stopAll: (): void => {
      runs.stopAll()
    }
  }
}
