import { ConflictAnswerService } from '../Application/ConflictAnswerService'
import { ConflictWalkService } from '../Application/ConflictWalkService'
import { GitToolService } from '../Application/GitToolService'
import { MergeLaunchService } from '../Application/MergeLaunchService'
import { MergeRunService } from '../Application/MergeRunService'
import { RevisionFileService } from '../Application/RevisionFileService'
import { StagesService } from '../Application/StagesService'
import { gitConfig } from './gitConfig'
import { GitGateway } from './GitGateway'
import { LauncherFilesGateway } from './LauncherFilesGateway'
import { launcherPaths } from './launcherPaths'
import { mergeFiles } from './mergeFiles'
import type { MergePorts } from './MergePorts'
import type { MergeServices } from './MergeServices'

const textOf = (bytes: Uint8Array): string => Buffer.from(bytes).toString('utf8')
const bytesOf = (text: string): Uint8Array => Buffer.from(text, 'utf8')

function toolOver({ installing }: MergePorts): GitToolService {
  const isUnix = (): boolean => installing().platform !== 'win32' && process.platform !== 'win32'
  return new GitToolService({
    configure: gitConfig,
    files: new LauncherFilesGateway(isUnix),
    place: (): ReturnType<ConstructorParameters<typeof GitToolService>[0]['place']> => {
      const { executable, entry, ...machine } = installing()
      return { ...launcherPaths(machine), executable, entry }
    }
  })
}

// Every service of the module, over the real git and the real files.
export function newMergeServices(ports: MergePorts): MergeServices {
  const git = new GitGateway()
  const files = mergeFiles
  const walk = new ConflictWalkService(git, files)
  const stages = new StagesService(git, { bytesOf })
  const answers = new ConflictAnswerService({ walk, stages, git, files, textOf })
  const launch = new MergeLaunchService(files)
  return {
    walk,
    answers,
    run: new MergeRunService({ walk, answers, launch, stages, files, textOf }),
    tool: toolOver(ports),
    revisions: new RevisionFileService(git)
  }
}
