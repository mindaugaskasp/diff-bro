import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useLanStore } from '../../../../src/App/RendererProcess/LAN/useLanStore'
import { recordingApi } from '../recordingApi'

type Listener = (told: unknown) => unknown

const OK_REPLY = async (): Promise<object> => Promise.resolve({ ok: true, value: [] })
const LAN_STATE = {
  isEnabled: true,
  isVisible: true,
  hasPopups: true,
  silencedUntil: 0,
  name: '',
  isOnline: true,
  peers: []
}
const PERSON = { fp: 'fp-1', name: 'Ada' }
const PAIRING = { id: 'pair-1', role: 'adder', stage: 'enter-code', fp: 'fp-1', name: 'Ada' }

beforeEach(() => {
  setActivePinia(createPinia())
})

function listening(): {
  tell: (channel: string, told: unknown) => unknown
  answers: Record<string, (listener: Listener) => void>
} {
  const heard = new Map<string, Listener>()
  const listenOn =
    (channel: string) =>
    (listener: Listener): void => {
      heard.set(channel, listener)
    }
  const channels = ['onLanChanged', 'onLanPairing', 'onLanItemArrived', 'onLanItemsChanged']
  const tell = (channel: string, told: unknown): unknown => {
    const listener = heard.get(channel)
    if (!listener) throw new Error(`nothing listens on ${channel}`)
    return listener(told)
  }
  return {
    tell,
    answers: Object.fromEntries([...channels, 'onLanRevoked'].map((name) => [name, listenOn(name)]))
  }
}

describe('useLanStore', () => {
  it('asks main through window.api for each step of sharing', async () => {
    const api = recordingApi({ waitingOffers: OK_REPLY, stopSharingWith: OK_REPLY })
    const lan = useLanStore()
    await lan.update({ isEnabled: true })
    await lan.silence('forever')
    await lan.add(PERSON)
    lan.pairing = PAIRING
    await lan.submitCode('1234')
    lan.confirmAdd(true)
    lan.cancelPairing()
    await lan.pasteCode()
    await lan.declineOffer('offer-1')
    await lan.openOffer('offer-2')
    await lan.stopSharing(PERSON)
    expect(api.calls.map((call) => [call.channel, call.given[0]])).toEqual([
      ['updateSharing', { isEnabled: true }],
      ['silenceSharing', { choice: 'forever' }],
      ['addPeer', { fingerprint: 'fp-1' }],
      ['submitPairingCode', { id: 'pair-1', code: '1234' }],
      ['confirmPairing', { id: 'pair-1', isAccepted: true }],
      ['cancelPairing', { id: 'pair-1' }],
      ['pastePairingCode', {}],
      ['declineOffer', { id: 'offer-1' }],
      ['openOffer', { id: 'offer-2' }],
      ['stopSharingWith', { fingerprint: 'fp-1' }],
      ['waitingOffers', {}]
    ])
  })

  it('hears what main says without being asked', async () => {
    const { tell, answers } = listening()
    recordingApi({ ...answers, sharingState: OK_REPLY, waitingOffers: OK_REPLY })
    const lan = useLanStore()
    await lan.init()
    tell('onLanPairing', { ...PAIRING, stage: 'show-code' })
    tell('onLanRevoked', PERSON)
    await tell('onLanItemsChanged', undefined)
    await tell('onLanItemArrived', { id: 'offer-1' })
    tell('onLanChanged', { ...LAN_STATE, name: 'Desk' })
    expect([lan.pairing?.stage, lan.revokedBy, lan.name]).toEqual(['show-code', PERSON, 'Desk'])
  })
})
