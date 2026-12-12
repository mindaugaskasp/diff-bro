// Minimum passphrase length enforced when CREATING a passphrase-protected file
// (Tools encrypt, snippet export, config backup). Not enforced on the
// open/import side — there you must supply whatever the file was made with.
// The heavy scrypt cost (see the Vault module's pinnedCost) does the real work; this just
// stops trivially short passphrases at the UI.
import { MIN_PASSPHRASE_LENGTH as MIN_PASSPHRASE } from '../../Shared/Kernel/minPassphraseLength'

export const PASSPHRASE_HINT = `Passphrase must be at least ${MIN_PASSPHRASE} characters.`

export const passphraseTooShort = (p) => (p ?? '').length < MIN_PASSPHRASE
