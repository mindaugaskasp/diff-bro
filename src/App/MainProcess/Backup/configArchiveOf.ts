import type { BackupModule } from '../../../Modules/Backup/index'
import type { startSharing } from '../../../Modules/Sharing/index'
import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import type { Result } from '../../../Shared/Kernel/Result'

type Archive = Parameters<typeof startSharing>[0]['archive']
type Opened = Awaited<ReturnType<Archive['openConfig']>>
export type ConfigArchive = Pick<BackupModule, 'sealConfig' | 'openConfig' | 'zipArchive'>

// Backup decrypts JSON of any shape and Sharing vets it field by field, so a
// bundle's own fields are what crosses; a bundle of none is no configuration.
function fieldsOf(opened: Awaited<ReturnType<BackupModule['openConfig']>>): Opened {
  if (!opened.ok) return opened
  const bundle = opened.value
  if (bundle === null) return err('not-a-config-file')
  return ok(typeof bundle === 'object' ? Object.fromEntries(Object.entries(bundle)) : {})
}

// The configuration archive as Sharing asks for it, from the Backup module. A
// zip goes only to the destination the terminal named, taken once.
export function configArchiveOf(backup: ConfigArchive, takeTarget: () => string | null): Archive {
  return {
    sealConfig: async (bundle, passphrase) => backup.sealConfig(bundle, passphrase),
    // scrypt refused every non-string the window could send, as a wrong passphrase.
    openConfig: async (blob, passphrase) =>
      typeof passphrase === 'string'
        ? fieldsOf(await backup.openConfig(blob, passphrase))
        : err('wrong-passphrase'),
    zipArchive: (blob): Result<string, string> => {
      const target = takeTarget()
      return target === null ? err('no-backup-target') : backup.zipArchive(target, blob)
    }
  }
}
