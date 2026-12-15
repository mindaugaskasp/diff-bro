import { describe, expect, it } from 'vitest'
import type { ComparisonAdapter } from '../../../../../src/Modules/Comparison/Domain/Adapter/ComparisonAdapter'
import { resolveAdapter } from '../../../../../src/Modules/Comparison/Domain/Adapter/resolveAdapter'

const adapterFor = (id: string, extension: string): ComparisonAdapter => ({
  id,
  kind: id,
  isMatch: (file) => String(file?.name).endsWith(extension),
  comparableOf: () => ({ kind: id }),
  isSameContent: () => false
})

const [grid, plain] = [adapterFor('grid', '.csv'), adapterFor('plain', '.txt')]

describe('the adapter that reads a file', () => {
  it('is the first to claim it', () => {
    expect(resolveAdapter([grid, plain], { name: 'a.csv' }).id).toBe('grid')
    expect(resolveAdapter([grid, plain], { name: 'a.txt' }).id).toBe('plain')
  })

  it('is the last of the registry where none claims it, even of one', () => {
    expect(resolveAdapter([grid, plain], { name: 'a.bin' }).id).toBe('plain')
    expect(resolveAdapter([grid], null).id).toBe('grid')
  })
})
