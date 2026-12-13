import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { strToU8, zipSync } from 'fflate'
import { err } from '../../../Shared/Kernel/err'
import { faultMessage } from '../../../Shared/Kernel/faultMessage'
import { ok } from '../../../Shared/Kernel/ok'
import type { Result } from '../../../Shared/Kernel/Result'
import { BACKUP_ENTRY } from '../Domain/backupEntry'
import { checkDestination } from './checkDestination'

export interface ZipRequest {
  readonly target: string
  // The archive, already sealed under the passphrase.
  readonly sealed: string
  readonly appDirectory: string
}

const BEST_COMPRESSION = 9

// The container `diffbro backup <path>` writes: the sealed archive, in a zip.
// Answers with the absolute path, or with why it could not be written.
export function zipArchive(request: ZipRequest): Result<string, string> {
  const problem = checkDestination(request.target, request.appDirectory)
  if (problem !== null) return err(problem)
  const absolute = resolve(request.target)
  try {
    const zipped = zipSync({ [BACKUP_ENTRY]: strToU8(request.sealed) }, { level: BEST_COMPRESSION })
    writeFileSync(absolute, zipped)
    return ok(absolute)
  } catch (fault) {
    return err(faultMessage(fault))
  }
}
