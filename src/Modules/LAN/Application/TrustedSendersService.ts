import type { Sharing } from './Ports/Sharing'

// Who may send to this computer, as of the last look at the trust store. A
// frame's header is checked against it before a byte of its body is kept.
export class TrustedSendersService {
  private fingerprints = new Set<string>()

  public constructor(private readonly sharing: Sharing) {}

  public async refresh(): Promise<void> {
    const trusted = await this.sharing.trustedKeys()
    this.fingerprints = new Set(trusted.map((known) => known.fingerprint))
  }

  public isTrusted(fingerprint: unknown): boolean {
    return typeof fingerprint === 'string' && this.fingerprints.has(fingerprint)
  }
}
