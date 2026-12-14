import { beforeEach, describe, expect, it } from 'vitest'
import ProposalBar from '../../../../src/Modules/Claude/Renderer/ProposalBar.vue'
import type { Review } from '../../../../src/Modules/Claude/Renderer/Review'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { type ClaudeWorld, openClaudeWorld, proposalOf } from './claudeWorld'

type Bar = ReturnType<typeof mountComponent<typeof ProposalBar>>

let app: ClaudeWorld

beforeEach(async () => {
  app = openClaudeWorld()
  app.main.proposals = [proposalOf('p1', { note: 'faster' }), proposalOf('p2')]
  await app.store.loadInbox()
  await app.store.open('p1')
})

const REVIEWING: Review = { tabId: 'tab-1', isSnippet: true, savedId: null }

function barOver(review: Review): Bar {
  return mountComponent(ProposalBar, { store: app.store, review }, { pinia: app.pinia })
}

const bands = (bar: Bar): HTMLElement[] => bar.findAll('.received-band')

describe('ProposalBar', () => {
  it('shows nothing over a tab that reviews no proposal', () => {
    expect(bands(barOver({ ...REVIEWING, tabId: null }))).toEqual([])
    expect(bands(barOver({ ...REVIEWING, tabId: 'tab-2' }))).toEqual([])
  })

  it('names the proposal under review, with its note', () => {
    const bar = barOver(REVIEWING)
    expect(bar.find('.received-band').getAttribute('aria-label')).toBe('Proposed by Claude')
    expect(bar.find('.pb-note').textContent).toBe('· faster')
    expect(bar.find('.btn-primary').textContent.trim()).toBe('Accept · add to Snippets')
  })

  it('leaves the note out when there is none, or the inbox moved on', async () => {
    app.store.stopReviewing('tab-1')
    await app.store.open('p2')
    expect(barOver(REVIEWING).findAll('.pb-note')).toEqual([])
    app.store.inbox = []
    expect(barOver({ ...REVIEWING, tabId: 'tab-1' }).findAll('.pb-note')).toEqual([])
  })

  it('offers to save a comparison as a diff, and asks the tab to save', () => {
    const bar = barOver({ ...REVIEWING, isSnippet: false })
    expect(bar.find('.btn-primary').textContent.trim()).toBe('Accept · save diff')
    bar.find('.btn-primary').click()
    expect(bar.emissions('accept')).toEqual([[]])
  })

  it('discards the proposal, stops reviewing and closes its tab', async () => {
    const bar = barOver(REVIEWING)
    bar.find('.btn-ghost').click()
    await bar.settle()
    expect(app.store.undoable?.verb).toBe('discarded')
    expect(app.store.reviewing).toEqual({})
    expect(bar.emissions('close')).toEqual([['tab-1']])
    expect(bands(bar)).toEqual([])
  })

  it('files the proposal away once its tab is saved', async () => {
    const bar = barOver(REVIEWING)
    await bar.setProps({ review: { ...REVIEWING, savedId: 'saved-7' } })
    expect(app.store.undoable).toMatchObject({ verb: 'accepted', name: 'Proposal p1' })
    expect(app.store.undoable?.proposals).toEqual([
      { id: 'p1', kind: 'snippet', name: 'Proposal p1', savedId: 'saved-7' }
    ])
    expect(app.store.reviewing).toEqual({})
  })

  it('files nothing when the save is undone, or the tab reviews nothing', async () => {
    const bar = barOver({ ...REVIEWING, savedId: 'saved-7' })
    await bar.setProps({ review: REVIEWING })
    const elsewhere = barOver({ ...REVIEWING, tabId: 'tab-2' })
    await elsewhere.setProps({ review: { ...REVIEWING, tabId: 'tab-2', savedId: 'saved-8' } })
    expect(app.store.undoable).toBeNull()
    expect(app.store.reviewing).toEqual({ 'tab-1': 'p1' })
  })
})
