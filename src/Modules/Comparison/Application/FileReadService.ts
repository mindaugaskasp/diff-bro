import type { Result } from '../../../Shared/Kernel/Result'
import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import { fileTypeOf } from '../Domain/FileRead/fileTypeOf'
import type { ServedFile } from '../Domain/FileRead/ServedFile'
import { sizeLimitBytes } from '../Domain/FileRead/sizeLimitBytes'
import { STREAM_THRESHOLD_BYTES } from '../Domain/FileRead/streamThresholdBytes'
import { servedBytes } from './servedBytes'
import type { ReadRefusal } from '../Domain/FileRead/ReadRefusal'
import type { ReadPorts } from './ReadPorts'

// The file; null when the person declined a large one, or closed a dialog.
export type Served = Result<ServedFile | null, ReadRefusal>

const MEGABYTE = 1024 * 1024
const MOST_CLIPBOARD_FILES = 2
const MOST_PICKED_FILES = 2

// Reads the files a comparison is made of. Reading lives in main alone, and
// serves only paths the gate was told the person chose.
export class FileReadService {
  public constructor(private readonly ports: ReadPorts) {}

  // The open dialog: the person picked the file, so it may be read now and
  // quietly again later.
  public async pick(side: unknown, caller: unknown): Promise<Served> {
    const path = await this.ports.desk.pickFile(side, caller)
    if (path === null) return ok(null)
    this.ports.gate.allow(path)
    return this.serve(path, { caller, isQuiet: false })
  }

  // One dialog for both sides: the paths are vouched for here and read one by
  // one afterwards, each through the same gate and prompts as a dropped file.
  public async pickPair(caller: unknown): Promise<string[]> {
    const paths = (await this.ports.desk.pickFiles(caller)).slice(0, MOST_PICKED_FILES)
    for (const path of paths) this.ports.gate.allow(path)
    return paths
  }

  // A path can be a folder, gone or unreadable, from a drop as easily as
  // from the command line: that is answered, never thrown.
  public async read(path: unknown, asking: { caller: unknown; isQuiet: boolean }): Promise<Served> {
    const { gate, paths } = this.ports
    if (!gate.mayRead(path)) return err({ code: 'not-permitted' })
    try {
      return await this.serve(path, asking)
    } catch (fault) {
      const message = fault instanceof Error ? fault.message : String(fault)
      return err({ code: 'unreadable', name: paths.nameOf(path), path, message })
    }
  }

  // Files copied in a file manager, only on the person's own paste: what the
  // OS clipboard holds is never the window's to read unasked. Their paths
  // pass the same gate as a dialog pick before anything is read.
  public async clipboardFiles(caller: unknown): Promise<Served[]> {
    const { gate, paths, files, desk } = this.ports
    const served: Served[] = []
    if (!desk.isPasteGesture(caller)) return served
    for (const copied of (await desk.clipboardPaths()).slice(0, MOST_CLIPBOARD_FILES)) {
      const path = paths.canonical(copied)
      if (paths.isInProfile(path) || !(await files.isFile(path))) continue
      gate.allow(path)
      served.push(await this.serve(path, { caller, isQuiet: false }))
    }
    return served
  }

  private async serve(
    path: string,
    asking: { caller: unknown; isQuiet: boolean }
  ): Promise<Served> {
    const { paths, files, readers } = this.ports
    const file = { path, name: paths.nameOf(path), size: await files.sizeOf(path) }
    // Too large to hold: streaming is the answer to the question the size
    // prompt asks, so the prompt is not shown.
    if (fileTypeOf(file.name) === 'text' && file.size > STREAM_THRESHOLD_BYTES) {
      return ok({ ...file, kind: 'streamed' })
    }
    if (!(await this.isLoadAllowed(file, asking))) return ok(null)
    if (!asking.isQuiet) this.ports.desk.announceReading(asking.caller)
    return servedBytes(file, await files.bytesAt(path), readers)
  }

  // A quiet read, a refresh on focus, never asks: it skips the reload.
  private async isLoadAllowed(
    file: { name: string; size: number },
    asking: { caller: unknown; isQuiet: boolean }
  ): Promise<boolean> {
    const { desk } = this.ports
    const fileType = fileTypeOf(file.name)
    if (file.size <= sizeLimitBytes(fileType, desk.sizeLimitMb(fileType))) return true
    if (asking.isQuiet) return false
    const megabytes = (file.size / MEGABYTE).toFixed(1)
    return desk.isLargeLoadConfirmed({ name: file.name, megabytes }, asking.caller)
  }
}
