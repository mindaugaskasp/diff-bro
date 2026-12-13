import type { ModuleApi } from '../composePreload'

type SharingApi = Pick<
  ModuleApi,
  | 'backupConfig'
  | 'backupConfigTo'
  | 'copyKey'
  | 'destroyRetiredKeys'
  | 'exportDiff'
  | 'exportKey'
  | 'importDiffAt'
  | 'importDiff'
  | 'ownFingerprint'
  | 'ownKeyLabel'
  | 'peekClipboardKey'
  | 'pickKeyFile'
  | 'readKeyFile'
  | 'removeTrusted'
  | 'renameTrusted'
  | 'restoreConfig'
  | 'retiredKeyCount'
  | 'rotateKey'
  | 'trustKey'
  | 'keepTrustedEmail'
  | 'trustedKeys'
>

// Sealed diff sharing, keys and the configuration archive. No key material
// crosses here in either direction.
export function sharingApi(modules: ModuleApi): SharingApi {
  return {
    backupConfig: modules.backupConfig,
    backupConfigTo: modules.backupConfigTo,
    copyKey: modules.copyKey,
    destroyRetiredKeys: modules.destroyRetiredKeys,
    exportDiff: modules.exportDiff,
    exportKey: modules.exportKey,
    importDiffAt: modules.importDiffAt,
    importDiff: modules.importDiff,
    ownFingerprint: modules.ownFingerprint,
    ownKeyLabel: modules.ownKeyLabel,
    peekClipboardKey: modules.peekClipboardKey,
    pickKeyFile: modules.pickKeyFile,
    readKeyFile: modules.readKeyFile,
    removeTrusted: modules.removeTrusted,
    renameTrusted: modules.renameTrusted,
    restoreConfig: modules.restoreConfig,
    retiredKeyCount: modules.retiredKeyCount,
    rotateKey: modules.rotateKey,
    trustKey: modules.trustKey,
    keepTrustedEmail: modules.keepTrustedEmail,
    trustedKeys: modules.trustedKeys
  }
}
