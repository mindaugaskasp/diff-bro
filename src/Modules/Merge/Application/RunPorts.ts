import type { ConflictAnswerService } from './ConflictAnswerService'
import type { ConflictWalkService } from './ConflictWalkService'
import type { MergeLaunchService } from './MergeLaunchService'
import type { MergeFiles } from './Ports/MergeFiles'
import type { StagesService } from './StagesService'

export interface RunPorts {
  readonly walk: ConflictWalkService
  readonly answers: ConflictAnswerService
  readonly launch: MergeLaunchService
  readonly stages: StagesService
  readonly files: MergeFiles
  readonly textOf: (bytes: Uint8Array) => string
}
