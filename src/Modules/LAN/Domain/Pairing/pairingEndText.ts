export interface EndText {
  // Catalogue keys.
  readonly title: string
  readonly note: string | undefined
  // What the person can do next, when there is something.
  readonly action: 'retry' | null
}

const TITLES: ReadonlyMap<string, string> = new Map([
  ['mismatch', 'lan.result.mismatch'],
  ['expired', 'lan.result.expired'],
  ['cancelled', 'lan.result.cancelled'],
  ['connection-lost', 'lan.result.connectionLost'],
  ['declined', 'lan.result.declined']
])
const RETRIED = ['mismatch', 'expired', 'connection-lost']

function noteOf(stage: string, isAdder: boolean): string | undefined {
  const notes = new Map([
    ['mismatch', isAdder ? 'lan.result.mismatchAdder' : 'lan.result.requestNewCode'],
    ['expired', isAdder ? 'lan.result.expiredAdder' : 'lan.result.requestNewCode'],
    ['cancelled', 'lan.result.cancelledNote'],
    ['connection-lost', 'lan.result.connectionLostNote']
  ])
  return notes.get(stage)
}

// What a request that ended says, or null while it goes on. Only the side
// that asked can try again.
export function pairingEndText({ role, stage }: { role: string; stage: string }): EndText | null {
  const title = TITLES.get(stage)
  if (title === undefined) return null
  const isAdder = role === 'adder'
  return {
    title,
    note: noteOf(stage, isAdder),
    action: isAdder && RETRIED.includes(stage) ? 'retry' : null
  }
}
