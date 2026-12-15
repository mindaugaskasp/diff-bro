import type { Acked } from './Acked'

const ACK_FORMAT = 'diffbro-ack/1'

// The fixed text an acknowledgement signs: another copy of the app reads it the same.
export function ackMessage({ kind, digest, isOk, reason = '' }: Acked): Buffer {
  return Buffer.from([ACK_FORMAT, kind, digest, isOk ? '1' : '0', reason].join('|'))
}
