import { beforeEach, describe, expect, it } from 'vitest'
import ClaudeActivity from '../../../../src/Modules/Claude/Renderer/ClaudeActivity.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { type ClaudeWorld, openClaudeWorld } from './claudeWorld'

let app: ClaudeWorld

beforeEach(() => {
  app = openClaudeWorld()
})

const age = (when: number): string => `${String(when)}m ago`

async function activityShown(): Promise<ReturnType<typeof mountComponent<typeof ClaudeActivity>>> {
  const mounted = mountComponent(ClaudeActivity, { store: app.store, age }, { pinia: app.pinia })
  await mounted.settle()
  return mounted
}

const rowsOf = (mounted: { findAll: (selector: string) => HTMLElement[] }): string[][] =>
  mounted
    .findAll('.activity-list li')
    .map((row) => [...row.children].map((cell) => cell.textContent))

describe('ClaudeActivity', () => {
  it('says Claude has asked nothing, with nothing to delete', async () => {
    const mounted = await activityShown()
    expect(mounted.find('.activity-empty').textContent).toBe(
      'Claude hasn’t asked for anything yet.'
    )
    expect(mounted.findAll('button')).toEqual([])
    expect(mounted.findAll('.activity-list')).toEqual([])
  })

  it('lists what Claude did, newest first, by tool, name and age', async () => {
    app.main.activity = [
      { when: 2, tool: 'get_snippet', touched: 'Fix' },
      { when: 1, tool: 'list_snippets', touched: null }
    ]
    const mounted = await activityShown()
    expect(rowsOf(mounted)).toEqual([
      ['get_snippet', 'Fix', '2m ago'],
      ['list_snippets', '', '1m ago']
    ])
    expect(mounted.findAll('.activity-empty')).toEqual([])
  })

  it('deletes the activity when asked', async () => {
    app.main.activity = [{ when: 2, tool: 'get_snippet', touched: 'Fix' }]
    const mounted = await activityShown()
    mounted.find('button').click()
    await mounted.settle()
    expect(app.main.asked).toEqual(['clear activity'])
    expect(rowsOf(mounted)).toEqual([])
    expect(mounted.find('.activity-empty').textContent).toBe(
      'Claude hasn’t asked for anything yet.'
    )
  })
})
