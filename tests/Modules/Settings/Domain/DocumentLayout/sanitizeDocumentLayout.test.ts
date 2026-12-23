import { describe, expect, it } from 'vitest'
import { sanitizeDocumentLayout } from '../../../../../src/Modules/Settings/Domain/DocumentLayout/sanitizeDocumentLayout'

describe('sanitizeDocumentLayout', () => {
  it('keeps a layout the app has', () => {
    expect(sanitizeDocumentLayout('column')).toBe('column')
    expect(sanitizeDocumentLayout('page')).toBe('page')
  })

  it('falls back to the page for anything else', () => {
    expect(sanitizeDocumentLayout('poster')).toBe('page')
    expect(sanitizeDocumentLayout(undefined)).toBe('page')
  })
})
