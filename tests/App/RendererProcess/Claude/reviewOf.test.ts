import { describe, expect, it } from 'vitest'
import { reviewOf } from '../../../../src/App/RendererProcess/Claude/reviewOf'

describe('reviewOf', () => {
  it('reads a snippet tab as saved once its snippet has an id', () => {
    const tab = { id: 'tab-1', kind: 'snippet', snippet: { id: 'snippet-1' } }
    expect(reviewOf(tab)).toEqual({ tabId: 'tab-1', isSnippet: true, savedId: 'snippet-1' })
  })

  it('reads a comparison tab as saved once it has a library entry', () => {
    const tab = { id: 'tab-2', kind: 'diff', entryId: 'entry-1' }
    expect(reviewOf(tab)).toEqual({ tabId: 'tab-2', isSnippet: false, savedId: 'entry-1' })
  })

  it('reads an unsaved snippet, and a tab with no id, as having none', () => {
    const tab = { id: '', kind: 'snippet', snippet: null }
    expect(reviewOf(tab)).toEqual({ tabId: null, isSnippet: true, savedId: null })
  })

  it('reads what is no tab at all as nothing on screen', () => {
    expect(reviewOf('tab')).toEqual({ tabId: null, isSnippet: false, savedId: null })
  })
})
