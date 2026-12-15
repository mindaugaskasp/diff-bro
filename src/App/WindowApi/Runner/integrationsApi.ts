import type { ModuleApi } from '../composePreload'
import type { PreloadPorts } from '../Channel/PreloadPorts'

type Told = (told: unknown) => void

type Calls = Pick<
  ModuleApi,
  | 'shimStatus'
  | 'installShim'
  | 'removeShim'
  | 'runnerStatus'
  | 'enableLanguage'
  | 'browseProgram'
  | 'chooseProgram'
  | 'useProgramPath'
  | 'findPrograms'
  | 'disableLanguage'
  | 'setStopAfter'
  | 'startRun'
  | 'stopRun'
>

type Events = Record<'onRunOutput' | 'onRunExit', (listener: Told) => void>

function runnerEvents(listen: PreloadPorts['listen']): Events {
  return {
    onRunOutput: (listener): void => {
      listen('run:output', listener)
    },
    onRunExit: (listener): void => {
      listen('run:exit', listener)
    }
  }
}

// The terminal command's shim, and running a snippet: a program is a row of
// what main found, or a path main checks and confirms in its own dialog.
export function integrationsApi(
  modules: ModuleApi,
  listen: PreloadPorts['listen']
): Calls & Events {
  return {
    shimStatus: modules.shimStatus,
    installShim: modules.installShim,
    removeShim: modules.removeShim,
    runnerStatus: modules.runnerStatus,
    enableLanguage: modules.enableLanguage,
    browseProgram: modules.browseProgram,
    chooseProgram: modules.chooseProgram,
    useProgramPath: modules.useProgramPath,
    findPrograms: modules.findPrograms,
    disableLanguage: modules.disableLanguage,
    setStopAfter: modules.setStopAfter,
    startRun: modules.startRun,
    stopRun: modules.stopRun,
    ...runnerEvents(listen)
  }
}
