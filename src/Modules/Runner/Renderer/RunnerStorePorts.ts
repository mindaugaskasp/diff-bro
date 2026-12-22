import type { RunnerClient } from '../Contract/RunnerClient'
import type { RunReports } from './RunReports'

export interface RunnerStorePorts {
  readonly client: RunnerClient
  readonly reports: RunReports
}
