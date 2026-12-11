import type {
  KdfCost,
  KeyDeriver
} from '../../../src/Modules/TextTools/Application/Ports/KeyDeriver'

export const FAKE_COST: KdfCost = { N: 2, r: 1, p: 1 }

// Derives a key that is its inputs, spelled out, so a test can read what was asked for.
export class FakeKeyDeriver implements KeyDeriver {
  public readonly pinnedCost = FAKE_COST
  public readonly derived: string[] = []

  public costFrom(recorded: unknown): KdfCost | null {
    return JSON.stringify(recorded) === JSON.stringify(FAKE_COST) ? FAKE_COST : null
  }

  public deriveKey(passphrase: string, salt: Uint8Array, cost: KdfCost): Promise<Uint8Array> {
    const key = `${passphrase}|${salt.join('.')}|${String(cost.N)}`
    this.derived.push(key)
    return Promise.resolve(new TextEncoder().encode(key))
  }
}
