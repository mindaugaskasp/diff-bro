import type { ExportService } from '../Application/ExportService'
import type { FileReadService } from '../Application/FileReadService'
import type { ReadGateService } from '../Application/ReadGateService'
import type { StreamSessionService } from '../Application/StreamSessionService'

export interface ComparisonServices {
  readonly gate: ReadGateService
  readonly reads: FileReadService
  readonly exports: ExportService
  readonly streams: StreamSessionService
}
