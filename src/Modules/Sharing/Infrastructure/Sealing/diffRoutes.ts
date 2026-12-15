import { type Route, route } from '../../../../Shared/Ipc/route'
import type { Result } from '../../../../Shared/Kernel/Result'
import { err } from '../../../../Shared/Kernel/err'
import { ok } from '../../../../Shared/Kernel/ok'
import type { Written } from '../../Application/DiffShareService'
import type { OpenedDiff } from '../../Application/Ports/Sealing'
import { backupConfigChannel } from '../../Contract/BackupConfigChannel'
import { backupConfigToChannel } from '../../Contract/BackupConfigToChannel'
import { exportDiffChannel } from '../../Contract/ExportDiffChannel'
import { importDiffAtChannel } from '../../Contract/ImportDiffAtChannel'
import { importDiffChannel } from '../../Contract/ImportDiffChannel'
import { restoreConfigChannel } from '../../Contract/RestoreConfigChannel'
import type { ServiceSet } from '../Wiring/ServiceSet'

interface Refusal {
  readonly code: string
  readonly from?: string
  readonly signer?: string
}

type Opened = Result<{ entry: unknown; from: string; signer: string }, Refusal>

function openedAnswer(opened: OpenedDiff | null): Opened {
  if (opened === null) return err({ code: 'cancelled' })
  if (opened.ok) return ok({ entry: opened.entry, from: opened.from, signer: opened.signer })
  const { error: code, from, signer } = opened
  return err({
    code,
    ...(from === undefined ? {} : { from }),
    ...(signer === undefined ? {} : { signer })
  })
}

// Where the file went and who it is for, by the names this machine knows them under.
function writtenAnswer(written: Written): Result<{ path: string; to: string }, string> {
  if (written.ok) {
    const names = written.recipients.map((key) => String(key['label']))
    return ok({ path: written.path, to: names.join(', ') })
  }
  return err('error' in written ? written.error : 'cancelled')
}

export function diffRoutes({ store, diffs, archive }: ServiceSet): Route[] {
  return [
    route(exportDiffChannel, async ({ entry, fingerprints }) => {
      const identity = await store.identity()
      return writtenAnswer(await diffs.sealAndWrite({ entry, fingerprints, identity }))
    }),
    route(importDiffChannel, async () => openedAnswer(await diffs.pickedDiff())),
    route(importDiffAtChannel, async ({ path }) => openedAnswer(await diffs.droppedDiff(path))),
    route(backupConfigChannel, ({ bundle, passphrase }) => archive.backup(bundle, passphrase)),
    route(backupConfigToChannel, ({ bundle, passphrase, target }) =>
      archive.backupTo(bundle, passphrase, target)
    ),
    route(restoreConfigChannel, ({ passphrase }) => archive.restore(passphrase))
  ]
}
