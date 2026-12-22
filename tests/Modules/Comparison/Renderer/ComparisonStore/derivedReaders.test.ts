import { createPinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { createComparisonStore } from '../../../../../src/Modules/Comparison/Renderer/ComparisonStore/createComparisonStore'
import type { ComparisonStorePorts } from '../../../../../src/Modules/Comparison/Renderer/ComparisonStore/ComparisonStorePorts'

const refuse = (): never => {
  throw new Error('not asked here')
}

function countingPorts(): { ports: ComparisonStorePorts; reads: Record<string, number> } {
  const reads: Record<string, number> = {}
  const counting =
    <TArgs extends unknown[], TAnswer>(name: string, answer: (...given: TArgs) => TAnswer) =>
    (...given: TArgs): TAnswer => {
      reads[name] = (reads[name] ?? 0) + 1
      return answer(...given)
    }
  const ports: ComparisonStorePorts = {
    files: { pick: refuse, pickPair: refuse, read: refuse },
    outlet: { copyText: refuse, copyFile: refuse, exportText: refuse, patchFileName: refuse },
    adapters: {
      kindOf: counting('kindOf', () => 'text'),
      comparableOf: counting('comparableOf', (file) => ({ kind: 'text', text: file.name })),
      isSameContent: refuse
    },
    semantics: {
      structuredFormat: counting('structuredFormat', () => 'json'),
      structureDiff: refuse,
      lockPair: counting('lockPair', () => null),
      delimiter: counting('delimiter', () => null),
      gridOf: refuse,
      detectLanguage: refuse
    },
    formatter: { hintOf: () => null, pretty: refuse },
    library: {
      importFromFile: refuse,
      sourceOf: refuse,
      keepClipboard: refuse,
      openSnippet: refuse,
      savedDiff: refuse
    }
  }
  return { ports, reads }
}

describe('what a comparison derives from its two sides', () => {
  it('is read once per pair of sides, however often the chrome asks', () => {
    const { ports, reads } = countingPorts()
    const store = createComparisonStore(ports)(createPinia())
    store.left = { name: 'a.json', content: '{"a":1}' }
    store.right = { name: 'b.json', content: '{"a":2}' }
    store.semanticView = true
    for (let asked = 0; asked < 10; asked += 1) {
      store.comparableKind()
      store.leftComparable()
      store.canCompareStructure()
    }
    expect(reads).toEqual({
      kindOf: 2,
      comparableOf: 1,
      structuredFormat: 1,
      lockPair: 1,
      delimiter: 1
    })
  })

  it('is read again once a side is replaced', () => {
    const { ports, reads } = countingPorts()
    const store = createComparisonStore(ports)(createPinia())
    store.left = { name: 'a.json', content: '{"a":1}' }
    store.right = { name: 'b.json', content: '{"a":2}' }
    store.semanticView = true
    store.comparableKind()
    store.right = { name: 'c.json', content: '{"a":3}' }
    store.comparableKind()
    expect([reads['kindOf'], reads['lockPair'], reads['structuredFormat']]).toEqual([3, 2, 2])
  })
})
