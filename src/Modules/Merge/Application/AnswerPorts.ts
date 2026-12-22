import type { ConflictWalkService } from './ConflictWalkService'
import type { Git } from './Ports/Git'
import type { MergeFiles } from './Ports/MergeFiles'
import type { StagesService } from './StagesService'

export interface AnswerPorts {
  readonly walk: ConflictWalkService
  readonly stages: StagesService
  readonly git: Git
  readonly files: MergeFiles
  readonly textOf: (bytes: Uint8Array) => string
}
