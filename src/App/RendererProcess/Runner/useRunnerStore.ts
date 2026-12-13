import {
  type RunnerClient,
  type RunnerStorePorts,
  createRunnerStore
} from '../../../Modules/Runner/renderer'

const client: RunnerClient = {
  runnerStatus: (request) => window.api.runnerStatus(request),
  enableLanguage: (request) => window.api.enableLanguage(request),
  browseProgram: (request) => window.api.browseProgram(request),
  chooseProgram: (request) => window.api.chooseProgram(request),
  useProgramPath: (request) => window.api.useProgramPath(request),
  findPrograms: (request) => window.api.findPrograms(request),
  disableLanguage: (request) => window.api.disableLanguage(request),
  setStopAfter: (request) => window.api.setStopAfter(request),
  startRun: (request) => window.api.startRun(request),
  stopRun: (request) => window.api.stopRun(request)
}

// What main sends while a run goes on.
const reports: RunnerStorePorts['reports'] = {
  onOutput: (listener): void => {
    window.api.onRunOutput(listener)
  },
  onExit: (listener): void => {
    window.api.onRunExit(listener)
  }
}

export const useRunnerStore = createRunnerStore({ client, reports })
