import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import type { Result } from '../../../Shared/Kernel/Result'
import { bodyText } from '../Domain/bodyText'
import { headerText } from '../Domain/headerText'
import { isValidEmail } from '../Domain/isValidEmail'
import { MAX_MAILTO_LENGTH } from '../Domain/maxMailtoLength'

export interface Message {
  // One address or several.
  readonly to: readonly string[]
  readonly subject?: string | undefined
  readonly body?: string | undefined
  // The key hand-off's opt-in: that draft goes to someone not yet in the trust
  // store, so the user addresses it.
  readonly isUnaddressedAllowed?: boolean | undefined
}

export type MailtoError = 'bad-address' | 'too-long'

function recipientsOf(message: Message): string[] | null {
  const isUnaddressedAllowed = message.isUnaddressedAllowed === true
  const recipients = message.to
    .map((address) => address.trim())
    .filter((address) => address !== '' || !isUnaddressedAllowed)
  if (recipients.length === 0 && !isUnaddressedAllowed) return null
  return recipients.every(isValidEmail) ? recipients : null
}

// Everything variable goes through URLSearchParams, so a note holding & or ?
// becomes text in the body and never a new parameter. No path here can add
// `attach`: it is not standardised, is not honoured, and was once a way to
// make a mail client read a local file.
function queryOf(message: Message): string {
  const params = new URLSearchParams()
  const subject = headerText(message.subject ?? '')
  const body = bodyText(message.body ?? '')
  if (subject !== '') params.set('subject', subject)
  if (body !== '') params.set('body', body)
  // URLSearchParams writes a space as +, which RFC 6068 reads as a literal
  // plus; strict clients then draw "Sealed+diff". %20 means a space in both.
  return params.toString().replaceAll('+', '%20')
}

export function buildMailto(message: Message): Result<string, MailtoError> {
  const recipients = recipientsOf(message)
  if (!recipients) return err('bad-address')
  // The recipients are path, not query: each address is encoded so a comma can
  // only be the separator. @ is put back, as RFC 6068 allows and every client
  // expects; left as %40 the URL is one the policy does not recognise.
  const path = recipients
    .map((address) => encodeURIComponent(address).replaceAll('%40', '@'))
    .join(',')
  const query = queryOf(message)
  const url = `mailto:${path}${query === '' ? '' : `?${query}`}`
  return url.length > MAX_MAILTO_LENGTH ? err('too-long') : ok(url)
}
