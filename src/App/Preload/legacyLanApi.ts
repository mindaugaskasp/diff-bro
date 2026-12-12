import { LanStateSchema } from '../../Modules/LAN/Contract/LanStateSchema'
import type { ModuleApi } from './composePreload'

type Fields = Readonly<Record<string, unknown>>
type State = Extract<Awaited<ReturnType<ModuleApi['sharingState']>>, { ok: true }>['value']
// What a channel answered: what it told, or why it refused.
type Answered =
  | { readonly ok: true; readonly ['value']: object | null }
  | { readonly ok: false; readonly error: string }
type Listen = (channel: string, listener: (told: unknown) => void) => void

// The settings and peers under the names the legacy renderer reads.
function legacyState({ isEnabled, isVisible, hasPopups, isOnline, peers, ...kept }: State): Fields {
  return {
    ...kept,
    enabled: isEnabled,
    visible: isVisible,
    popups: hasPopups,
    online: isOnline,
    peers: peers.map(({ isTrusted, ...peer }) => ({ ...peer, trusted: isTrusted }))
  }
}

const flagOf = (given: unknown): boolean | undefined =>
  typeof given === 'boolean' ? given : undefined

function patchOf(patch: unknown): Parameters<ModuleApi['updateSharing']>[0] {
  const given: Fields = typeof patch === 'object' && patch !== null ? { ...patch } : {}
  return {
    isEnabled: flagOf(given['enabled']),
    isVisible: flagOf(given['visible']),
    hasPopups: flagOf(given['popups']),
    name: typeof given['name'] === 'string' ? given['name'] : undefined
  }
}

// An answer as the legacy renderer reads one: ok beside what was told, or an error.
function legacyAnswer(answer: Answered): Fields {
  return answer.ok ? { ok: true, ...answer.value } : { error: answer.error }
}

function pairingApi(modules: ModuleApi): Fields {
  return {
    lanAdd: async (fingerprint: unknown) =>
      legacyAnswer(await modules.addPeer({ fingerprint: String(fingerprint) })),
    lanSubmitCode: async (id: unknown, code: unknown): Promise<Fields> => {
      const answer = await modules.submitPairingCode({ id: String(id), code: String(code) })
      return answer.ok ? { ok: true, matched: answer.value.isMatched } : { error: answer.error }
    },
    lanCancel: async (id: unknown) => legacyAnswer(await modules.cancelPairing({ id: String(id) })),
    lanConfirm: async (id: unknown, isAccepted: unknown) =>
      legacyAnswer(
        await modules.confirmPairing({ id: String(id), isAccepted: isAccepted === true })
      ),
    lanPasteCode: async () => legacyAnswer(await modules.pastePairingCode({}))
  }
}

function offerApi(modules: ModuleApi): Fields {
  return {
    lanSend: async (request: unknown): Promise<Fields> => {
      const { fps, snippet, diff }: Fields =
        typeof request === 'object' && request !== null ? { ...request } : {}
      return legacyAnswer(await modules.sendToPeers({ fps, snippet, diff }))
    },
    lanItems: async (): Promise<unknown[]> => {
      const answer = await modules.waitingOffers({})
      return answer.ok ? answer.value : []
    },
    lanOpenItem: async (id: unknown) => legacyAnswer(await modules.openOffer({ id: String(id) })),
    lanDeclineItem: async (id: unknown) => legacyAnswer(await modules.declineOffer({ id })),
    lanStopSharing: async (fingerprint: unknown) =>
      legacyAnswer(await modules.stopSharingWith({ fingerprint: String(fingerprint) }))
  }
}

async function stateOf(asking: ReturnType<ModuleApi['sharingState']>): Promise<Fields> {
  const answer = await asking
  return answer.ok ? legacyState(answer.value) : {}
}

// A length that is no choice at all changes nothing, as it always did.
async function silencedState(modules: ModuleApi, choice: unknown): Promise<Fields> {
  if (typeof choice !== 'number' && typeof choice !== 'string')
    return stateOf(modules.sharingState({}))
  return stateOf(modules.silenceSharing({ choice }))
}

function eventsApi(listen: Listen): Fields {
  const passedOn =
    (channel: string) =>
    (listener: (told: unknown) => void): void => {
      listen(channel, listener)
    }
  return {
    onLanChanged: (listener: (snapshot: Fields) => void): void => {
      listen('lan:changed', (told) => {
        listener(legacyState(LanStateSchema.parse(told)))
      })
    },
    onLanPairing: passedOn('lan:pairing'),
    onLanItemArrived: passedOn('lan:itemArrived'),
    onLanItemsChanged: passedOn('lan:itemsChanged'),
    onLanRevoked: passedOn('lan:revoked')
  }
}

// The names and shapes the legacy LAN renderer still uses; it goes when that
// renderer converts. Names and fingerprints only: the renderer never sees an
// address or a port.
export function legacyLanApi(modules: ModuleApi, listen: Listen): Fields {
  return {
    lanState: () => stateOf(modules.sharingState({})),
    lanUpdate: (patch: unknown) => stateOf(modules.updateSharing(patchOf(patch))),
    lanSilence: (choice: unknown) => silencedState(modules, choice),
    ...pairingApi(modules),
    ...offerApi(modules),
    ...eventsApi(listen)
  }
}
