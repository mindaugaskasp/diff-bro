import { describe, expect, expectTypeOf, it } from 'vitest'
import type { Brand } from '../../../src/Shared/Kernel/Brand'
import { brandOf } from '../../../src/Shared/Kernel/brandOf'
import type { KeyMaterial } from '../../../src/Shared/Kernel/KeyMaterial'

type EntryId = Brand<string, 'EntryId'>
type TabId = Brand<string, 'TabId'>

describe('brandOf', () => {
  it('leaves the value itself untouched', () => {
    const entryId: EntryId = brandOf('e-1')
    expect(entryId).toBe('e-1')
  })

  it('keeps two ids of the same base type apart', () => {
    expectTypeOf<EntryId>().not.toEqualTypeOf<TabId>()
    expectTypeOf<EntryId>().not.toExtend<TabId>()
    expectTypeOf<EntryId>().toExtend<string>()
  })

  it('does not let a plain string stand in for an id', () => {
    expectTypeOf<string>().not.toExtend<EntryId>()
  })

  it('brands key material over bytes, not over text', () => {
    const bytes = new Uint8Array([1, 2])
    const material: KeyMaterial = brandOf(bytes)
    expect(material).toBe(bytes)
    expectTypeOf<Uint8Array>().not.toExtend<KeyMaterial>()
  })
})
