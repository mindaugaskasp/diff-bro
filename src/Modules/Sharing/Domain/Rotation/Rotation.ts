// A key rotation, stated by the key material itself and signed by both keys:
// the old one says "this is my successor", the new one "I claim that
// predecessor". It is advisory. Whoever holds a leaked old key can sign one,
// so it turns "unknown key" into "a successor to a key you trust", which
// lowers the check and never replaces it.
export interface Rotation {
  readonly format: string
  readonly from: string
  readonly to: string
  readonly at: number
  readonly byPrevious: string
  readonly bySelf: string
}
