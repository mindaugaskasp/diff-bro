import { defineStore } from 'pinia'
import { isPassphraseTooShort } from '../../../Shared/Kernel/isPassphraseTooShort'
import { MIN_PASSPHRASE_LENGTH } from '../../../Shared/Kernel/minPassphraseLength'
import { t } from '../../../Shared/Ui/Locale/t'
import type {
  ConfigBackupActions,
  ConfigBackupPorts,
  ConfigBackupState,
  ConfigBackupStoreDefinition,
  NoGetters,
  Written
} from './ConfigBackupStore'

type Self = ConfigBackupState & ConfigBackupActions

const NAME = 'configBackup'

function restoreNotice(code: string): string {
  return t(
    code === 'wrong-passphrase'
      ? 'configBackupNotices.wrongPassphrase'
      : 'configBackupNotices.notABackup'
  )
}

// What to say of a write: where it went, why it did not, or nothing for a cancel.
function writtenNotice(written: Written, key: string): string | null {
  if (written.kind === 'cancelled') return null
  if (written.kind === 'written') return t(key, { path: written.path })
  return written.reason ?? t('configBackupNotices.failed')
}

async function restoreWith(ports: ConfigBackupPorts, passphrase: string): Promise<void> {
  const restored = await ports.archive.restore(passphrase)
  if (restored.kind === 'cancelled') return
  if (restored.kind === 'restored') await ports.apply(restored.parts)
  ports.showNotice(
    restored.kind === 'restored' ? t('configBackupNotices.restored') : restoreNotice(restored.code)
  )
}

function archiveActions(
  ports: ConfigBackupPorts
): Pick<ConfigBackupActions, 'run' | 'runTo' | 'restore'> & ThisType<Self> {
  const say = (notice: string | null): void => {
    if (notice !== null) ports.showNotice(notice)
  }
  return {
    // The save dialog's failure is main's own message and is not shown.
    async run(passphrase): Promise<void> {
      const written = await ports.archive.backup(await ports.collect(), passphrase)
      const shown = written.kind === 'failed' ? { kind: written.kind } : written
      say(writtenNotice(shown, 'configBackupNotices.backedUpTo'))
    },
    // `diffbro backup <path>`: the same seal, written where the terminal said.
    async runTo(target, passphrase): Promise<Written> {
      const written = await ports.archive.backupTo(await ports.collect(), passphrase, target)
      say(writtenNotice(written, 'configBackupNotices.writtenTo'))
      return written
    },
    restore: (passphrase) => restoreWith(ports, passphrase)
  }
}

// Backing up and restoring the whole configuration as one passphrase-sealed archive.
export function createConfigBackupStore(ports: ConfigBackupPorts): ConfigBackupStoreDefinition {
  return defineStore<'configBackup', ConfigBackupState, NoGetters, ConfigBackupActions>(NAME, {
    state: () => ({ mode: null, pendingPath: null }),
    actions: {
      ...archiveActions(ports),
      open(mode): void {
        this.mode = mode
      },
      close(): void {
        this.mode = null
        this.pendingPath = null
      },
      // A backup creates the file, so it asks for a passphrase of some length;
      // a restore must take whatever the backup was made with.
      async submit(passphrase): Promise<'done' | 'kept-open'> {
        if (this.mode === 'backup' && isPassphraseTooShort(passphrase)) {
          ports.showNotice(t('passphrase.tooShort', { count: String(MIN_PASSPHRASE_LENGTH) }))
          return 'kept-open'
        }
        if (this.mode === 'restore') await this.restore(passphrase)
        else if (this.pendingPath === null) await this.run(passphrase)
        else await this.runTo(this.pendingPath, passphrase)
        return 'done'
      }
    }
  })
}
