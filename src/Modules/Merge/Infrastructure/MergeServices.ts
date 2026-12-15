import type { ConflictAnswerService } from '../Application/ConflictAnswerService'
import type { ConflictWalkService } from '../Application/ConflictWalkService'
import type { GitToolService } from '../Application/GitToolService'
import type { MergeRunService } from '../Application/MergeRunService'
import type { RevisionFileService } from '../Application/RevisionFileService'

export interface MergeServices {
  readonly run: MergeRunService
  readonly walk: ConflictWalkService
  readonly answers: ConflictAnswerService
  readonly tool: GitToolService
  readonly revisions: RevisionFileService
}
