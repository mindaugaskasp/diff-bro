import { branchNameVector } from '../Domain/Git/branchNameVector'
import { isBinary } from '../Domain/ConflictEntry/isBinary'
import { MAX_MERGE_BYTES } from '../Domain/ConflictEntry/maxMergeBytes'
import { stageVector } from '../Domain/Git/stageVector'
import type { Git } from './Ports/Git'
import type { Stages } from './Stages'
import type { Ran } from './Ports/Ran'

interface Encoding {
  readonly bytesOf: (text: string) => Uint8Array
}

// A branch name and nothing else: `name-rev` answers `main~2` for a commit
// that is no branch tip, which names no side.
const BRANCH = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/

// What the view needs about a conflict, read out of git and not out of the
// working copy's markers.
export class StagesService {
  public constructor(
    private readonly git: Git,
    private readonly encoding: Encoding
  ) {}

  // Null when git cannot give both sides: the view then rebuilds them from
  // the markers, which is the designed fallback.
  public async stagesOf(root: string, rel: string): Promise<Stages | null> {
    try {
      const reads = [1, 2, 3].map((stage) => this.git.run(stageVector(stage, rel), root))
      const [first, ours, theirs] = await Promise.all(reads)
      if (!this.isUsable(ours) || !this.isUsable(theirs)) return null
      const [oursName, theirsName] = await Promise.all([
        this.branchOf('HEAD', root),
        this.branchOf('MERGE_HEAD', root)
      ])
      const ancestor = this.isUsable(first) ? first.output : null
      return { ours: ours.output, theirs: theirs.output, ['base']: ancestor, oursName, theirsName }
    } catch {
      return null
    }
  }

  // A stage that is too big, or is not text, is not shown.
  private isUsable(stage: Ran | undefined): stage is Ran {
    if (!stage?.isDone) return false
    const bytes = this.encoding.bytesOf(stage.output)
    return bytes.byteLength <= MAX_MERGE_BYTES && !isBinary(bytes)
  }

  private async branchOf(ref: 'HEAD' | 'MERGE_HEAD', root: string): Promise<string> {
    const named = await this.git.run(branchNameVector(ref), root)
    const name = named.isDone ? named.output.trim() : ''
    return BRANCH.test(name) ? name : ''
  }
}
