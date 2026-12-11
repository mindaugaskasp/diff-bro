import { bodyText } from './bodyText'
import { headerText } from './headerText'

export interface KeyMessage {
  readonly subject: string
  readonly body: string
}

const SUBJECT = 'My Diff Bro key'

// The message around an emailed public key. The fingerprint in the body is the
// point: it is the out-of-band check to make before trusting anything. The
// label passes headerText like any subject.
export function keyMessage(label: string, fingerprint: string): KeyMessage {
  const named = headerText(label)
  return {
    subject: named === '' ? SUBJECT : `${SUBJECT} — ${named}`,
    body: bodyText(
      'My Diff Bro public key is attached — paste it from the clipboard if it is not.\n\n' +
        'Import it in Diff Bro via Security → Add Trusted Key.\n\n' +
        `Verify the fingerprint with me before trusting it: ${fingerprint}`
    )
  }
}
