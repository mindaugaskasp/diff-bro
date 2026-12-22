import type { FileDesk } from './Ports/FileDesk'
import type { FileStore } from './Ports/FileStore'
import type { PathRules } from './Ports/PathRules'
import type { Readers } from './Ports/Readers'
import type { ReadGateService } from './ReadGateService'

export interface ReadPorts {
  readonly gate: ReadGateService
  readonly paths: PathRules
  readonly files: FileStore
  readonly desk: FileDesk
  readonly readers: Readers
}
