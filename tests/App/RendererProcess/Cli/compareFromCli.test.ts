import { describe, expect, it, vi } from 'vitest'
import type { CliComparing } from '../../../../src/App/RendererProcess/Cli/CliComparing'
import { compareFromCli } from '../../../../src/App/RendererProcess/Cli/compareFromCli'

const fullWindow = (): CliComparing & { refused: unknown[] } => {
  const refused: unknown[] = []
  return {
    refused,
    diff: {
      left: { name: 'open.txt' },
      right: null,
      blockedFiles: [],
      receive: vi.fn(),
      showNotice: vi.fn(),
      $patch: ({ blockedFiles }): void => {
        refused.push(...blockedFiles)
      }
    },
    tabs: { canHost: () => false, newTab: vi.fn(), markActiveTransient: vi.fn() }
  }
}

describe('compareFromCli', () => {
  it('names only the files it was given among what it refused', async () => {
    const stores = fullWindow()
    await compareFromCli(stores, [null, 3, '/w/a.txt', { name: 'HEAD:b.txt' }], false)
    expect(stores.refused).toEqual(['/w/a.txt', { name: 'HEAD:b.txt' }])
  })
})
