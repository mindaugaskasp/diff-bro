import { type Ref, ref } from 'vue'

interface VersionPair {
  readonly before: string
  readonly after: string
}

// The history's selected pair. Each selection waits on two decrypts, so a
// slow one can land after a newer click; only the latest selection may
// set the pair, since its "after" is what "Copy this version" serves.
export function useVersionPair(textAt: (index: number) => Promise<string>): {
  selected: Ref<number>
  pair: Ref<VersionPair>
  select: (index: number, previous: number) => Promise<void>
} {
  const selected = ref(-1)
  const pair = ref<VersionPair>({ before: '', after: '' })
  const select = async (index: number, previous: number): Promise<void> => {
    selected.value = index
    const before = previous < 0 ? '' : await textAt(previous)
    const next = { before, after: await textAt(index) }
    if (selected.value === index) pair.value = next
  }
  return { selected, pair, select }
}
