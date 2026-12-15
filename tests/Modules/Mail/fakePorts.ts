import type { HandoffPorts } from '../../../src/Modules/Mail/index'
import { ok } from '../../../src/Shared/Kernel/ok'

export interface Seen {
  readonly policyAsked: [url: string, isUnaddressedAllowed: boolean][]
  readonly confirmedBy: unknown[]
  readonly openedUrls: string[]
}

// Ports on which every step succeeds; a test replaces what it is about.
export function fakePorts(replaced: Partial<HandoffPorts> = {}): {
  ports: HandoffPorts
  seen: Seen
} {
  const seen: Seen = { policyAsked: [], confirmedBy: [], openedUrls: [] }
  const ports: HandoffPorts = {
    addressesFor: () => Promise.resolve(ok([{ label: 'Ana', email: 'ana@example.com' }])),
    sealAndWrite: () => Promise.resolve({ kind: 'sealed', path: '/out/sealed.diffbro' }),
    publicKeyFile: () =>
      Promise.resolve(
        ok({ name: 'key.diffbrokey', bytes: new Uint8Array(1), label: 'Ana', fingerprint: 'fp' })
      ),
    stageFile: () => Promise.resolve(ok('/stage/key.diffbrokey')),
    copyPath: () => Promise.resolve(ok(null)),
    isSafeMailtoUrl: (url, isUnaddressedAllowed) => {
      seen.policyAsked.push([url, isUnaddressedAllowed])
      return true
    },
    isConfirmed: (caller) => {
      seen.confirmedBy.push(caller)
      return Promise.resolve(true)
    },
    openExternal: (url) => {
      seen.openedUrls.push(url)
      return Promise.resolve()
    },
    revealFile: (): void => undefined,
    translate: (key) => key,
    ...replaced
  }
  return { ports, seen }
}
