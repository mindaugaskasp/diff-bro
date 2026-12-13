import type { SharingMail } from '../../../Modules/Sharing/renderer'
import { useEmailStore } from '../Mail/useEmailStore'

type KeyEmail = Awaited<ReturnType<SharingMail['emailKey']>>

// The key hand-off still answers in the legacy shape: ok, a closed dialog,
// or an error code.
function keyEmailOutcome(answer: Readonly<Record<string, unknown>>): KeyEmail {
  if (answer['ok'] === true) return { kind: 'opened' }
  const code = answer['error']
  return typeof code === 'string' ? { kind: 'refused', code } : { kind: 'closed' }
}

// The hand-off to the mail app is the Mail module's.
export const sharingMail: SharingMail = {
  shouldReveal: () => useEmailStore().shouldRevealAfterCreate,
  compose: ({ entry, recipientFps, to: shown, onSealed }) =>
    useEmailStore().compose({ entry, recipientFps, to: [...shown], onSealed }),
  emailKey: async (label, shouldReveal) =>
    keyEmailOutcome(
      await window.api.emailKey({
        label: typeof label === 'string' ? label : undefined,
        reveal: shouldReveal
      })
    )
}
