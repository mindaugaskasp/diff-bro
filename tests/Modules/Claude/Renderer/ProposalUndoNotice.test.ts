import { beforeEach, describe, expect, it } from 'vitest'
import ProposalUndoNotice from '../../../../src/Modules/Claude/Renderer/ProposalUndoNotice.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { type ClaudeWorld, openClaudeWorld, proposalOf } from './claudeWorld'

type Notice = ReturnType<typeof mountComponent<typeof ProposalUndoNotice>>

let app: ClaudeWorld

beforeEach(async () => {
  app = openClaudeWorld()
  app.main.proposals = [proposalOf('p1'), proposalOf('p2'), proposalOf('p3')]
  await app.store.loadInbox()
})

function noticeShown(): Notice {
  return mountComponent(ProposalUndoNotice, { store: app.store }, { pinia: app.pinia })
}

const said = (notice: Notice): string[] =>
  notice.findAll('.proposal-undo span').map((line) => line.textContent)

describe('ProposalUndoNotice', () => {
  it('shows nothing while nothing can be undone', () => {
    expect(noticeShown().findAll('.proposal-undo')).toEqual([])
  })

  it('names the one proposal discarded, and counts many', async () => {
    const notice = noticeShown()
    app.store.discard('p1')
    await notice.settle()
    expect(said(notice)).toEqual(['Discarded Proposal p1'])
    app.store.discardAll('snippet')
    await notice.settle()
    expect(said(notice)).toEqual(['Discarded 2 proposals'])
  })

  it('names the one proposal accepted, and counts many', async () => {
    const notice = noticeShown()
    app.store.settleAccepted('p1', 'saved-1')
    await notice.settle()
    expect(said(notice)).toEqual(['Added Proposal p1'])
    app.store.toggleSelected('p2')
    app.store.toggleSelected('p3')
    await app.store.acceptSelected()
    await notice.settle()
    expect(said(notice)).toEqual(['Accepted 2 proposals'])
  })

  it('undoes the act when asked', async () => {
    const notice = noticeShown()
    app.store.discard('p1')
    await notice.settle()
    notice.find('.proposal-undo button').click()
    await notice.settle()
    expect(app.store.undoable).toBeNull()
    expect(app.store.pendingProposals().map(({ id }) => id)).toEqual(['p1', 'p2', 'p3'])
  })
})
