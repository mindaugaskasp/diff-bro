const RETRY = ['mismatch', 'expired', 'connection-lost']
const TITLES = {
  mismatch: 'lan.result.mismatch',
  expired: 'lan.result.expired',
  cancelled: 'lan.result.cancelled',
  'connection-lost': 'lan.result.connectionLost',
  declined: 'lan.result.declined'
}

const notesFor = (adder) => ({
  mismatch: adder ? 'lan.result.mismatchAdder' : 'lan.result.requestNewCode',
  expired: adder ? 'lan.result.expiredAdder' : 'lan.result.requestNewCode',
  cancelled: 'lan.result.cancelledNote',
  'connection-lost': 'lan.result.connectionLostNote'
})

export function pairingResult({ role, stage }) {
  // Own keys only: a stage named `toString` is not a result.
  if (!Object.hasOwn(TITLES, stage)) return null
  const adder = role === 'adder'
  const notes = notesFor(adder)
  const note = Object.hasOwn(notes, stage) ? notes[stage] : undefined
  const action = adder && RETRY.includes(stage) ? 'retry' : null
  return { title: TITLES[stage], note, action }
}
