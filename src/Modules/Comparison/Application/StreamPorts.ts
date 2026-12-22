import type { Readers } from './Ports/Readers'
import type { ReadGateService } from './ReadGateService'

export interface StreamPorts {
  readonly gate: ReadGateService
  readonly readers: Readers
  readonly newToken: () => string
}
