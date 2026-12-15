import { randomUUID } from 'node:crypto'
import type { Route } from '../../../Shared/Ipc/route'
import { ExportService } from '../Application/ExportService'
import { FileReadService } from '../Application/FileReadService'
import { ReadGateService } from '../Application/ReadGateService'
import { StreamSessionService } from '../Application/StreamSessionService'
import type { ComparisonPorts } from './ComparisonPorts'
import { comparisonRoutes } from './comparisonRoutes'
import { fileStore } from './fileStore'
import { pathRules } from './pathRules'
import { readersOver } from './readersOver'
import { streamRoutes } from './streamRoutes'

// Reading the files a comparison is made of, and the streamed comparison of
// files too large to hold. The rest of main reaches the read gate here; a
// window reaches it only through the channels.
export interface ComparisonModule {
  readonly routes: Route[]
  // A path named on the app's own command line carries the authority of one
  // picked in the open dialog: the person typed it in their shell.
  readonly allowPath: (path: unknown) => void
  readonly mayReadPath: (path: unknown) => boolean
}

export function startComparison(ports: ComparisonPorts): ComparisonModule {
  const paths = pathRules(ports.profileFolder)
  const readers = readersOver(ports)
  const gate = new ReadGateService(paths)
  const services = {
    gate,
    reads: new FileReadService({ gate, paths, files: fileStore, desk: ports.desk, readers }),
    exports: new ExportService(fileStore, ports.desk),
    streams: new StreamSessionService({ gate, readers, newToken: randomUUID })
  }
  return {
    routes: [...comparisonRoutes(services), ...streamRoutes(services)],
    allowPath: (path): void => {
      gate.allow(path)
    },
    mayReadPath: (path) => gate.mayRead(path)
  }
}
