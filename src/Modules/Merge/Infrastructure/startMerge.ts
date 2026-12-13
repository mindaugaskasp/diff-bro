import type { Route } from '../../../Shared/Ipc/route'
import type { Launched } from '../Application/Launched'
import type { RevisionFile } from '../Application/RevisionFileService'
import type { Revision } from '../Domain/Revision/Revision'
import type { MergePorts } from './MergePorts'
import { mergeRoutes } from './mergeRoutes'
import { newMergeServices } from './newMergeServices'
import { sweptLeftovers } from './sweptLeftovers'
import { toolRoutes } from './toolRoutes'

// Git as this app meets it: a `git mergetool` run, reading a file out of a
// revision, and registering as git's diff and merge tool. The rest of main
// reaches it here; a window reaches it only through the channels.
export interface MergeModule {
  readonly routes: Route[]
  // git launched the tool for one conflicted file.
  readonly launch: (merged: string) => Promise<Launched>
  readonly fileAt: (side: Revision, folder: string) => Promise<RevisionFile>
  // How many of the diff launcher's stale folders were removed.
  readonly sweepLeftovers: () => number
}

export function startMerge(ports: MergePorts): MergeModule {
  const services = newMergeServices(ports)
  return {
    routes: [...mergeRoutes(services), ...toolRoutes(services, ports)],
    launch: (merged) => services.run.launch(merged),
    fileAt: (side, folder) => services.revisions.fileAt(side, folder),
    sweepLeftovers: () => sweptLeftovers(ports.leftoversFolder())
  }
}
