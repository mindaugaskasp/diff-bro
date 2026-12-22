import { describe, expect, it, vi } from 'vitest'
import { saveDraft } from '../../../../src/Modules/QuickLook/Renderer/saveDraft'
import type { ComposeLibrary } from '../../../../src/Modules/QuickLook/Renderer/ComposeLibrary'

const DRAFT = { name: 'n', content: 'c', language: 'auto', tags: [], isContentChanged: true }

function libraryThat(isWritable?: boolean): ComposeLibrary & {
  readonly create: ReturnType<typeof vi.fn>
  readonly update: ReturnType<typeof vi.fn>
} {
  return {
    create: vi.fn(async () => Promise.resolve('new-id')),
    update: vi.fn(async () => Promise.resolve(null)),
    load: async () => Promise.resolve(null),
    ...(isWritable === undefined ? {} : { isWritable: (): boolean => isWritable })
  }
}

describe('keeping a draft', () => {
  it('writes nothing to a library that could not be read, new or edited', async () => {
    const library = libraryThat(false)
    expect(await saveDraft(library, null, DRAFT)).toBeNull()
    expect(await saveDraft(library, 'kept', DRAFT)).toBeNull()
    expect(library.create).not.toHaveBeenCalled()
    expect(library.update).not.toHaveBeenCalled()
  })

  it('creates or updates a library that reads, or that says nothing of it', async () => {
    for (const library of [libraryThat(true), libraryThat()]) {
      expect(await saveDraft(library, null, DRAFT)).toBe('new-id')
      expect(await saveDraft(library, 'kept', DRAFT)).toBe('kept')
    }
  })
})
