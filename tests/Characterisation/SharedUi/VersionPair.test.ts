// The history dialog's diff pair: two decrypts race per selection, and the
// copy button serves pair.after — a stale load landing after a newer click
// would put the WRONG version on the clipboard.
import { describe, expect, it } from 'vitest'
import { useVersionPair } from './subject'

interface Gate {
  open: () => void
  opened: Promise<void>
}

const gate = (): Gate => {
  const held: { open: () => void } = { open: (): void => undefined }
  const opened = new Promise<void>((resolve) => {
    held.open = resolve
  })
  return {
    open: (): void => {
      held.open()
    },
    opened
  }
}

const versionText = async (index: number): Promise<string> => Promise.resolve(`v${String(index)}`)

describe('useVersionPair', () => {
  it('starts on the current version with nothing loaded', () => {
    const { selected, pair } = useVersionPair(versionText)
    expect(selected.value).toBe(-1)
    expect(pair.value).toEqual({ before: '', after: '' })
  })

  it('loads the selected version against its predecessor', async () => {
    const { pair, select } = useVersionPair(versionText)
    await select(2, 1)
    expect(pair.value).toEqual({ before: 'v1', after: 'v2' })
  })

  it('the oldest version diffs against nothing', async () => {
    const { pair, select } = useVersionPair(versionText)
    await select(0, -1)
    expect(pair.value).toEqual({ before: '', after: 'v0' })
  })

  it('a stale load never overwrites a newer selection', async () => {
    const slow = gate()
    const textAt = async (index: number): Promise<string> => {
      if (index === 9) await slow.opened
      return `v${String(index)}`
    }
    const { selected, pair, select } = useVersionPair(textAt)

    const first = select(9, 8)
    await select(2, 1)
    slow.open()
    await first

    expect(selected.value).toBe(2)
    expect(pair.value).toEqual({ before: 'v1', after: 'v2' })
  })
})
