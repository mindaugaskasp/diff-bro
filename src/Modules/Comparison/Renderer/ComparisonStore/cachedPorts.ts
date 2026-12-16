import type { ComparisonStorePorts } from './ComparisonPorts'
import type { LoadedSide } from './ComparisonState'

type SideRead<TAnswer> = (side: LoadedSide) => TAnswer
type PairRead<TSide, TAnswer> = (left: TSide, right: TSide) => TAnswer

function perSide<TAnswer>(read: SideRead<TAnswer>): SideRead<TAnswer> {
  const answers = new WeakMap<LoadedSide, { answer: TAnswer }>()
  return (side) => {
    const kept = answers.get(side) ?? { answer: read(side) }
    answers.set(side, kept)
    return kept.answer
  }
}

function lastPair<TSide, TAnswer>(read: PairRead<TSide, TAnswer>): PairRead<TSide, TAnswer> {
  let last: { left: TSide; right: TSide; answer: TAnswer } | null = null
  return (left, right) => {
    if (last?.left !== left || last.right !== right)
      last = { left, right, answer: read(left, right) }
    return last.answer
  }
}

// A side is replaced, never edited, so what is read off it is read once per
// side, or once per pair: the chrome asks the same question many times a render.
export function cachedPorts(ports: ComparisonStorePorts): ComparisonStorePorts {
  const { adapters, semantics } = ports
  return {
    ...ports,
    adapters: {
      ...adapters,
      kindOf: perSide(adapters.kindOf),
      comparableOf: perSide(adapters.comparableOf)
    },
    semantics: {
      ...semantics,
      structuredFormat: lastPair(semantics.structuredFormat),
      lockPair: lastPair(semantics.lockPair),
      delimiter: lastPair(semantics.delimiter)
    }
  }
}
