import { beforeEach, describe, expect, it } from 'vitest'
import ProposalsGroup from '../../../../src/Modules/Claude/Renderer/ProposalsGroup.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { type ClaudeWorld, openClaudeWorld, proposalOf } from './claudeWorld'

type Group = ReturnType<typeof mountComponent<typeof ProposalsGroup>>
type Kind = 'snippet' | 'comparison'

let app: ClaudeWorld

beforeEach(async () => {
  app = openClaudeWorld()
  app.main.proposals = [
    proposalOf('s1', { name: 'Fix', tags: ['db', 'hot'] }),
    proposalOf('s2', { name: 'Plain' }),
    proposalOf('d1', { kind: 'comparison', name: 'Before/after', tags: ['ignored'] })
  ]
  await app.store.loadInbox()
})

function groupOf(kind: Kind, activeTabId: string | null = null): Group {
  return mountComponent(
    ProposalsGroup,
    { store: app.store, kind, activeTabId },
    { pinia: app.pinia }
  )
}

function openNames(activeTabId: string | null): string[] {
  const group = groupOf('snippet', activeTabId)
  const names = group.findAll('.pg-row.open .row-2-name').map((name) => name.textContent)
  group.unmount()
  return names
}

const rows = (group: Group): string[] =>
  group
    .findAll('.row-2-text')
    .map((text) => [...text.children].map((part) => part.textContent).join(' | '))

const headButtons = (group: Group): string[] =>
  group.findAll('.pg-head button').map((button) => button.textContent.trim())

const entry = (group: Group, id: string): HTMLElement => group.find(`.pg-entry[data-id="${id}"]`)

async function press(group: Group, selector: string): Promise<void> {
  group.find(selector).click()
  await group.settle()
}

describe('ProposalsGroup', () => {
  it('shows nothing when no proposal of its kind waits', async () => {
    app.main.proposals = []
    await app.store.loadInbox()
    expect(groupOf('snippet').findAll('.proposals')).toEqual([])
  })

  it('lists the snippets Claude proposed, each with its tags', () => {
    const group = groupOf('snippet')
    expect(group.find('.count-chip').textContent).toBe('2')
    expect(rows(group)).toEqual(['Fix | db, hot', 'Plain'])
    expect(headButtons(group)).toEqual(['Discard all', 'Select'])
  })

  it('lists a comparison by its name alone, with no discard-all for one', () => {
    const group = groupOf('comparison')
    expect(rows(group)).toEqual(['Before/after'])
    expect(group.findAll('.row-2-meta')).toEqual([])
    expect(headButtons(group)).toEqual(['Select'])
  })

  it('marks the proposal open in the active tab', async () => {
    await app.store.open('s2')
    expect(openNames('tab-1')).toEqual(['Plain'])
    expect(openNames('tab-9')).toEqual([])
    expect(openNames(null)).toEqual([])
  })

  it('opens a proposal that is picked', async () => {
    const group = groupOf('snippet')
    entry(group, 's1').click()
    await group.settle()
    expect(app.store.reviewing).toEqual({ 'tab-1': 's1' })
  })

  it('asks before discarding them all, and keeps them on cancel', async () => {
    const group = groupOf('snippet')
    await press(group, '.pg-head .btn-ghost')
    expect(group.find('.dialog-note').textContent).toBe(
      '2 proposals from Claude will be discarded.'
    )
    await press(group, '.dialog .btn-ghost')
    expect(group.findAll('.dialog')).toEqual([])
    expect(app.store.undoable).toBeNull()
    await press(group, '.pg-head .btn-ghost')
    await press(group, '.dialog .btn-primary')
    expect(group.findAll('.dialog')).toEqual([])
    expect(app.store.undoable).toMatchObject({ verb: 'discarded', count: 2 })
  })
})

describe('choosing several proposals', () => {
  it('ticks what is picked, and counts it', async () => {
    const group = groupOf('snippet')
    await press(group, '.pg-head .btn-sm:not(.btn-ghost)')
    expect(headButtons(group)).toEqual(['Done'])
    expect(group.find('.pg-count').textContent).toBe('0 selected')
    expect(group.find('.pg-selection .btn-primary', HTMLButtonElement).disabled).toBe(true)
    entry(group, 's2').click()
    await group.settle()
    expect(app.store.selectedIds).toEqual(['s2'])
    expect(group.find('.pg-count').textContent).toBe('1 selected')
    const ticks = group
      .findAll('.pg-check')
      .map((tick) => tick instanceof HTMLInputElement && tick.checked)
    expect(ticks).toEqual([false, true])
    expect(group.find('.pg-selection .btn-primary', HTMLButtonElement).disabled).toBe(false)
  })

  it('clears the choice when done', async () => {
    const group = groupOf('snippet')
    await press(group, '.pg-head .btn-sm:not(.btn-ghost)')
    entry(group, 's1').click()
    await press(group, '.pg-head .btn-sm:not(.btn-ghost)')
    expect(app.store.selectedIds).toEqual([])
    expect(group.findAll('.pg-selection')).toEqual([])
    expect(headButtons(group)).toEqual(['Discard all', 'Select'])
  })

  it('accepts the chosen ones and leaves choosing', async () => {
    const group = groupOf('snippet')
    await press(group, '.pg-head .btn-sm:not(.btn-ghost)')
    entry(group, 's1').click()
    await group.settle()
    await press(group, '.pg-selection .btn-primary')
    expect(app.store.undoable).toMatchObject({ verb: 'accepted', count: 1, name: 'Fix' })
    expect(group.findAll('.pg-selection')).toEqual([])
  })

  it('discards the chosen ones and leaves choosing', async () => {
    const group = groupOf('snippet')
    await press(group, '.pg-head .btn-sm:not(.btn-ghost)')
    entry(group, 's2').click()
    await group.settle()
    await press(group, '.pg-selection .btn-ghost')
    expect(app.store.undoable).toMatchObject({ verb: 'discarded', count: 1, name: 'Plain' })
    expect(group.findAll('.pg-selection')).toEqual([])
  })
})
