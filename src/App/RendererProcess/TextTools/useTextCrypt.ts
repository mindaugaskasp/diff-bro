import { type Ref, ref } from 'vue'
import { TEXT_CRYPT_ERROR_KEYS } from '../../../Modules/TextTools/renderer'
import { isPassphraseTooShort } from '../../../Shared/Kernel/isPassphraseTooShort'
import { MIN_PASSPHRASE_LENGTH } from '../../../Shared/Kernel/minPassphraseLength'
import { t } from '../../../Shared/Ui/Locale/t'

type Decrypted =
  | { readonly ok: true; readonly plaintext: string }
  | { readonly ok: false; readonly error: keyof typeof TEXT_CRYPT_ERROR_KEYS }

// Main's text encryption, in the shapes the legacy preload still answers.
export interface TextCryptClient {
  readonly encryptText: (plaintext: string, passphrase: string) => Promise<string>
  readonly decryptText: (blob: string, passphrase: string) => Promise<Decrypted>
  readonly decryptTextRaw: (request: {
    readonly ciphertext: string
    readonly key: string
    readonly iv: string
  }) => Promise<Decrypted>
}

interface TextCryptState {
  readonly output: Ref<string>
  readonly passphrase: Ref<string>
  // A passphrase is AES-256-GCM both ways; a raw key is AES-256-CBC, decrypt only.
  readonly keyMode: Ref<'passphrase' | 'rawkey'>
  readonly rawKey: Ref<string>
  readonly rawIv: Ref<string>
  readonly error: Ref<string | null>
  readonly isBusy: Ref<boolean>
}

export type CryptDirection = 'encrypt' | 'decrypt'

export interface TextCrypt extends TextCryptState {
  readonly direction: Readonly<Ref<CryptDirection>>
  readonly chooseDirection: (next: CryptDirection) => void
  readonly run: () => Promise<void>
  readonly encrypt: () => Promise<void>
  readonly decrypt: () => Promise<void>
  readonly takeOutput: () => void
}

type Wiring = [TextCryptClient, TextCryptState, Ref<string>]

// no-param-reassign reads a handed-in ref's .value as the parameter itself.
function setRef<TContent>(target: Ref<TContent>, next: TContent): void {
  Object.assign(target, { value: next })
}

async function whileBusy(state: TextCryptState, work: () => Promise<void>): Promise<void> {
  setRef(state.isBusy, true)
  try {
    await work()
  } finally {
    setRef(state.isBusy, false)
  }
}

function settle(state: TextCryptState, answer: Decrypted): void {
  if (answer.ok) {
    setRef(state.output, answer.plaintext)
    return
  }
  setRef(state.output, '')
  setRef(state.error, t(TEXT_CRYPT_ERROR_KEYS[answer.error]))
}

function encryptRefusal(passphrase: string): string | null {
  if (!passphrase) return t('encryptDecryptDialog.passphraseFirst')
  return isPassphraseTooShort(passphrase)
    ? t('passphrase.tooShort', { count: MIN_PASSPHRASE_LENGTH })
    : null
}

// The call a decrypt makes, or why it cannot make one.
function decryptWork(...[client, state, input]: Wiring): (() => Promise<Decrypted>) | string {
  if (state.keyMode.value === 'rawkey') {
    if (!state.rawKey.value || !state.rawIv.value) return t('encryptDecryptDialog.keyAndIvNeeded')
    const request = { ciphertext: input.value, key: state.rawKey.value, iv: state.rawIv.value }
    return () => client.decryptTextRaw(request)
  }
  const passphrase = state.passphrase.value
  if (!passphrase) return t('encryptDecryptDialog.passphraseFirst')
  return () => client.decryptText(input.value, passphrase)
}

function encryptOf(...[client, state, input]: Wiring): () => Promise<void> {
  return async (): Promise<void> => {
    setRef(state.error, encryptRefusal(state.passphrase.value))
    if (state.error.value !== null) return
    await whileBusy(state, async () => {
      setRef(state.output, await client.encryptText(input.value, state.passphrase.value))
    })
  }
}

function decryptOf(...wiring: Wiring): () => Promise<void> {
  const [, state] = wiring
  return async (): Promise<void> => {
    setRef(state.error, null)
    const work = decryptWork(...wiring)
    if (typeof work === 'string') {
      setRef(state.error, work)
      return
    }
    await whileBusy(state, async () => {
      settle(state, await work())
    })
  }
}

// The encrypt and decrypt dialog's working state over the text in its input.
export function useTextCrypt(client: TextCryptClient, input: Ref<string>): TextCrypt {
  const state: TextCryptState = {
    output: ref(''),
    passphrase: ref(''),
    keyMode: ref('passphrase'),
    rawKey: ref(''),
    rawIv: ref(''),
    error: ref(null),
    isBusy: ref(false)
  }
  const direction = ref<CryptDirection>('encrypt')
  const encrypt = encryptOf(client, state, input)
  const decrypt = decryptOf(client, state, input)
  return {
    ...state,
    direction,
    chooseDirection: (next): void => {
      direction.value = next
      if (next === 'encrypt') setRef(state.keyMode, 'passphrase')
    },
    run: () => (direction.value === 'encrypt' ? encrypt() : decrypt()),
    encrypt,
    decrypt,
    takeOutput: (): void => {
      setRef(input, state.output.value)
      setRef(state.output, '')
      setRef(state.error, null)
    }
  }
}
