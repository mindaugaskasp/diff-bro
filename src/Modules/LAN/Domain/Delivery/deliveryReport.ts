import type { Delivery } from './Delivery'
import type { TrustedKey } from './TrustedKey'

export interface DeliveryReport {
  readonly sent: string[]
  readonly failed: { name: string; reason?: string | undefined }[]
}

// Who got it and who did not, by the names the user gave them.
export function deliveryReport(
  deliveries: readonly ({ readonly fp: string } & Delivery)[],
  trusted: readonly TrustedKey[]
): DeliveryReport {
  const nameOf = (fingerprint: string): string =>
    trusted.find((known) => known.fingerprint === fingerprint)?.label ?? fingerprint
  return {
    sent: deliveries.filter((delivery) => delivery.isOk).map((delivery) => nameOf(delivery.fp)),
    failed: deliveries
      .filter((delivery) => !delivery.isOk)
      .map((delivery) => ({ name: nameOf(delivery.fp), reason: delivery.reason }))
  }
}
