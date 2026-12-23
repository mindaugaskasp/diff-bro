import { describe, expect, it } from 'vitest'
import type { DiffTab } from '../../../../../src/Modules/Tabs/Domain/Tab/DiffTab'
import { sessionPause } from '../../../../../src/Modules/Tabs/Domain/Session/sessionPause'
import { sessionWeight } from '../../../../../src/Modules/Tabs/Domain/Session/sessionWeight'

const text = (length: number): string => 'x'.repeat(length)

const tabOf = (snapshot: DiffTab['snapshot']): DiffTab => ({
  id: 'a',
  title: 'a',
  diffSaved: false,
  snapshot
})

describe('how much text a session holds', () => {
  it('counts every text a tab would store: pasted, loaded and as it was on disk', () => {
    const tab = tabOf({
      pasteLeft: text(1),
      pasteRight: text(2),
      left: { content: text(4), diskContent: text(8) },
      right: { content: text(16) },
      pasteLeftFile: { content: text(32) },
      pasteRightFile: { content: text(64) }
    })
    expect(sessionWeight([tab], null)).toBe(127)
  })

  it('counts the document on screen beside the tabs, and nothing for what is no text', () => {
    const grid = tabOf({ left: { kind: 'spreadsheet', sheets: [] }, right: null, pasteLeft: 7 })
    const live = { snapshot: { pasteLeft: text(10) }, diffSaved: false }
    expect([sessionWeight([grid], live), sessionWeight([], null)]).toEqual([10, 0])
  })
})

describe('how long a session write waits for the typing to pause', () => {
  it('is the usual pause for a session of ordinary size', () => {
    expect([sessionPause(0, 500), sessionPause(499_999, 500)]).toEqual([500, 500])
  })

  it('grows a pause for each half million characters, to eight pauses at most', () => {
    expect([
      sessionPause(500_000, 500),
      sessionPause(1_200_000, 500),
      sessionPause(5_000_000, 500),
      sessionPause(50_000_000, 500)
    ]).toEqual([1000, 1500, 4000, 4000])
  })
})
