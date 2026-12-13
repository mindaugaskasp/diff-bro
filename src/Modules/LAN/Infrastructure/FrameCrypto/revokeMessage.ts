const REVOKE_FORMAT = 'diffbro-revoke/1'

// The fixed text a notice signs: who it is from, who it is for, and when. A
// notice for one person is no notice for another.
export function revokeMessage(signed: {
  readonly fp: string
  readonly recipient: string
  readonly when: number
}): Buffer {
  return Buffer.from([REVOKE_FORMAT, signed.fp, signed.recipient, signed.when].join('|'))
}
