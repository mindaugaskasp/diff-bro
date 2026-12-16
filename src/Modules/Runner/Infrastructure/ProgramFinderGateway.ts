import type { PathRefusal, ProgramFinder } from '../Application/Ports/ProgramFinder'
import { isTrap } from '../Domain/Program/isTrap'
import type { Language } from '../Domain/Language/Language'
import type { Program } from '../Domain/Program/Program'
import { candidatePaths } from './candidatePaths'
import type { Files } from './Files'
import type { Machine } from './Machine'
import { typedPathRefusal } from './typedPathRefusal'

export interface Finding {
  // Asked each time: the environment and the home folder can change.
  readonly machine: () => Omit<Machine, 'language'>
  readonly files: Files
  readonly versionOf: (exe: string, language: Language) => Promise<string | null>
}

// Finds installed interpreters without a shell: PATH plus fixed folders, read
// from the disk, and each one found asked for its version. They stay in PATH
// order, so the first, the one adopted, is the one a shell would run.
export class ProgramFinderGateway implements ProgramFinder {
  public constructor(private readonly finding: Finding) {}

  public async find(language: Language): Promise<Program[]> {
    const { files, versionOf } = this.finding
    const machine = { ...this.finding.machine(), language }
    const present = candidatePaths(machine, files.names).filter(
      (path) => files.isProgram(path) && !this.isTrap(path)
    )
    const probed = await Promise.all(
      this.oncePerFile(present).map(async (path) => ({
        path,
        version: await versionOf(path, language)
      }))
    )
    return probed.flatMap(({ path, version }) => (version === null ? [] : [{ path, version }]))
  }

  public isProgram(path: string): boolean {
    return this.finding.files.isProgram(path)
  }

  public typedPathRefusal(path: string): PathRefusal | null {
    return typedPathRefusal(path, {
      platform: this.finding.machine().platform,
      isProgram: (typed) => this.isProgram(typed),
      isTrap: (typed) => this.isTrap(typed)
    })
  }

  private isTrap(path: string): boolean {
    const { platform } = this.finding.machine()
    return isTrap(path, { platform, isProgram: (tools) => this.isProgram(tools) })
  }

  // The same file reached twice (a symlink, a merged /bin) is listed once,
  // under the first path it was reached by.
  private oncePerFile(paths: readonly string[]): string[] {
    const seen = new Set<string>()
    return paths.filter((path) => {
      const real = this.finding.files.realPath(path)
      if (seen.has(real)) return false
      seen.add(real)
      return true
    })
  }
}
