import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { useSettingsStore } from '../../../src/App/RendererProcess/Settings/useSettingsStore'
import { useSnippetStore } from '../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { freshDesk, lockKey, removeMain } from './desk'
import { seedFirstRunExamples } from './subject'

const V2_NAME = 'Example — Mermaid diagram, v2'

beforeEach(() => {
  freshDesk()
})
afterEach(() => {
  removeMain()
})

describe('seeding the first-run examples', () => {
  it('gives a fresh install the v2 diagram beside the other examples', async () => {
    await seedFirstRunExamples()
    const names = useSnippetStore().entries.map((entry) => entry.name)
    expect(names).toContain(V2_NAME)
    expect(names).toHaveLength(3)
    expect(useSettingsStore().examplesSeeded).toBe(true)
  })

  it('adds nothing for a profile that was seeded by an older version', async () => {
    useSettingsStore().markExamplesSeeded()
    await seedFirstRunExamples()
    expect(useSnippetStore().entries).toHaveLength(0)
  })

  it('adds nothing to a library that already holds snippets', async () => {
    const snippets = useSnippetStore()
    await snippets.create({ name: 'Mine', content: 'x', shouldMark: false })
    await seedFirstRunExamples()
    expect(snippets.entries.map((entry) => entry.name)).toEqual(['Mine'])
    expect(useSettingsStore().examplesSeeded).toBe(true)
  })

  it('tries again next launch when the vault key is unavailable', async () => {
    lockKey()
    await seedFirstRunExamples()
    expect(useSettingsStore().examplesSeeded).toBe(false)
  })

  it('seeds once: a second run adds nothing more', async () => {
    await seedFirstRunExamples()
    await seedFirstRunExamples()
    expect(useSnippetStore().entries).toHaveLength(3)
  })
})
