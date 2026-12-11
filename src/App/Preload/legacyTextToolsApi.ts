import type { ModuleApi } from './composePreload'

type Answer<TMethod extends keyof ModuleApi> = Awaited<ReturnType<ModuleApi[TMethod]>>
type Succeeded<TMethod extends keyof ModuleApi> = Extract<Answer<TMethod>, { ok: true }>['value']

type Decrypted =
  { readonly ok: true; readonly plaintext: string } | { readonly ok: false; readonly error: string }

type HashedFile =
  | NonNullable<Succeeded<'hashFile'>>
  | Readonly<Record<'canceled', true>>
  | { readonly error: string }

export interface LegacyTextToolsApi {
  readonly hashText: (text: string) => Promise<Succeeded<'hashText'>>
  readonly hashFile: () => Promise<HashedFile>
  readonly encryptText: (
    plaintext: string,
    passphrase: string,
    algorithm?: 'aes-256-gcm'
  ) => Promise<string>
  readonly decryptText: (blob: string, passphrase: string) => Promise<Decrypted>
  readonly decryptTextRaw: (
    request: Parameters<ModuleApi['decryptTextRaw']>[0]
  ) => Promise<Decrypted>
}

const NO_REFUSAL = 'A channel that has no refusal answered with one.'

function digestsOf(answer: Answer<'hashText'>): Succeeded<'hashText'> {
  if (!answer.ok) throw new Error(NO_REFUSAL)
  return answer.value
}

function blobOf(answer: Answer<'encryptText'>): string {
  if (!answer.ok) throw new Error(NO_REFUSAL)
  return answer.value.blob
}

function decryptedOf(answer: Answer<'decryptText' | 'decryptTextRaw'>): Decrypted {
  return answer.ok
    ? { ok: true, plaintext: answer.value.plaintext }
    : { ok: false, error: answer.error }
}

function hashedFileOf(answer: Answer<'hashFile'>): HashedFile {
  if (!answer.ok) return { error: answer.error }
  return answer.value ?? { canceled: true }
}

// These five still answer in the shapes the legacy renderer calls them by; each
// goes when its last legacy caller converts.
export function legacyTextToolsApi(modules: ModuleApi): LegacyTextToolsApi {
  return {
    hashText: async (text) => digestsOf(await modules.hashText({ text })),
    hashFile: async () => hashedFileOf(await modules.hashFile({})),
    encryptText: async (plaintext, passphrase, algorithm) =>
      blobOf(await modules.encryptText({ plaintext, passphrase, algorithm })),
    decryptText: async (blob, passphrase) =>
      decryptedOf(await modules.decryptText({ blob, passphrase })),
    decryptTextRaw: async (request) => decryptedOf(await modules.decryptTextRaw(request))
  }
}
