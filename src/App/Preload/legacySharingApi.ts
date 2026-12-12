import type { ModuleApi } from './composePreload'

type LegacyAnswer = Readonly<Record<string, unknown>>
type Answer = Readonly<Record<'ok', boolean>>

export interface LegacySharingApi {
  readonly ['listTrustedKeys']: () => Promise<unknown>
  readonly myFingerprint: () => Promise<unknown>
  readonly myKeyLabel: () => Promise<unknown>
  readonly shareExport: (entry: unknown, fingerprints: unknown) => Promise<LegacyAnswer>
  readonly shareImport: () => Promise<LegacyAnswer>
  readonly shareImportPath: (path: unknown) => Promise<LegacyAnswer>
  readonly exportPublicKey: (label?: unknown) => Promise<LegacyAnswer>
  readonly copyPublicKey: (label?: unknown) => Promise<LegacyAnswer>
  readonly addTrustedKey: () => Promise<LegacyAnswer>
  readonly readKeyFile: (path: unknown) => Promise<LegacyAnswer>
  readonly peekClipboardKey: () => Promise<LegacyAnswer>
  readonly addTrustedKeyNamed: (key: unknown, label: unknown) => Promise<LegacyAnswer>
  readonly renameTrusted: (fingerprint: unknown, label: unknown) => Promise<LegacyAnswer>
  readonly removeTrusted: (fingerprint: unknown) => Promise<LegacyAnswer>
  readonly setTrustedEmail: (fingerprint: unknown, email: unknown) => Promise<LegacyAnswer>
  readonly rotateKey: () => Promise<LegacyAnswer>
  readonly retiredKeyCount: () => Promise<unknown>
  readonly destroyRetiredKeys: () => Promise<LegacyAnswer>
  readonly backupConfig: (bundle: unknown, passphrase: unknown) => Promise<LegacyAnswer>
  readonly backupConfigTo: (
    ...given: [bundle: unknown, passphrase: unknown, target: unknown]
  ) => Promise<LegacyAnswer>
  readonly restoreConfig: (passphrase: unknown) => Promise<LegacyAnswer>
}

const CLOSED: LegacyAnswer = { canceled: true }

const fieldsOf = (given: unknown): LegacyAnswer =>
  typeof given === 'object' && given !== null ? { ...given } : {}

// A refusal that names the sender carries them beside its code.
function refusalAnswer(refusal: unknown): LegacyAnswer {
  const { code = refusal, ...who } = fieldsOf(refusal)
  return code === 'cancelled' ? CLOSED : { error: code, ...who }
}

// The shapes the legacy stores read: the answer's fields beside ok, the
// refusal under error, and a closed dialog under its own name.
async function legacyAnswer(asked: Promise<Answer>): Promise<LegacyAnswer> {
  const answer = await asked
  if (answer.ok) return { ok: true, ...fieldsOf(Reflect.get(answer, 'value')) }
  return refusalAnswer(Reflect.get(answer, 'error'))
}

async function toldBy(asked: Promise<Answer>): Promise<unknown> {
  const answer = await asked
  return answer.ok ? Reflect.get(answer, 'value') : null
}

type Own = Pick<
  LegacySharingApi,
  'myFingerprint' | 'myKeyLabel' | 'exportPublicKey' | 'copyPublicKey' | 'rotateKey'
> &
  Pick<LegacySharingApi, 'retiredKeyCount' | 'destroyRetiredKeys'>

function ownKeyApi(modules: ModuleApi): Own {
  return {
    myFingerprint: () => toldBy(modules.ownFingerprint({})),
    myKeyLabel: () => toldBy(modules.ownKeyLabel({})),
    exportPublicKey: (label) => legacyAnswer(modules.exportKey({ label })),
    copyPublicKey: (label) => legacyAnswer(modules.copyKey({ label })),
    rotateKey: () => legacyAnswer(modules.rotateKey({})),
    retiredKeyCount: () => toldBy(modules.retiredKeyCount({})),
    destroyRetiredKeys: () => legacyAnswer(modules.destroyRetiredKeys({}))
  }
}

type Trust = Pick<
  LegacySharingApi,
  'listTrustedKeys' | 'addTrustedKey' | 'readKeyFile' | 'peekClipboardKey' | 'addTrustedKeyNamed'
> &
  Pick<LegacySharingApi, 'renameTrusted' | 'removeTrusted' | 'setTrustedEmail'>

function trustApi(modules: ModuleApi): Trust {
  return {
    listTrustedKeys: () => toldBy(modules.trustedKeys({})),
    addTrustedKey: () => legacyAnswer(modules.pickKeyFile({})),
    readKeyFile: (path) => legacyAnswer(modules.readKeyFile({ path })),
    peekClipboardKey: () => legacyAnswer(modules.peekClipboardKey({})),
    addTrustedKeyNamed: (key, label) => legacyAnswer(modules.trustKey({ key, label })),
    renameTrusted: (fingerprint, label) =>
      legacyAnswer(modules.renameTrusted({ fingerprint, label })),
    removeTrusted: async (fingerprint): Promise<LegacyAnswer> => {
      const answer = await modules.removeTrusted({ fingerprint })
      return answer.ok ? { ok: true } : { ok: false, error: answer.error }
    },
    setTrustedEmail: (fingerprint, email) =>
      legacyAnswer(modules.keepTrustedEmail({ fingerprint, email }))
  }
}

type Files = Omit<LegacySharingApi, keyof Own | keyof Trust>

function fileApi(modules: ModuleApi): Files {
  return {
    shareExport: (entry, fingerprints) => legacyAnswer(modules.exportDiff({ entry, fingerprints })),
    shareImport: () => legacyAnswer(modules.importDiff({})),
    shareImportPath: (path) => legacyAnswer(modules.importDiffAt({ path })),
    backupConfig: (bundle, passphrase) =>
      legacyAnswer(modules.backupConfig({ bundle, passphrase })),
    backupConfigTo: async (bundle, passphrase, target): Promise<LegacyAnswer> => {
      const answer = await modules.backupConfigTo({ bundle, passphrase, target })
      return answer.ok ? { ok: true, ...answer.value } : { ok: false, error: answer.error }
    },
    restoreConfig: (passphrase) => legacyAnswer(modules.restoreConfig({ passphrase }))
  }
}

// Sharing's channels under the names and shapes the legacy stores still call.
export function legacySharingApi(modules: ModuleApi): LegacySharingApi {
  return { ...ownKeyApi(modules), ...trustApi(modules), ...fileApi(modules) }
}
