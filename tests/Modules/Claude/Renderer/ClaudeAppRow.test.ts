import { describe, expect, it } from 'vitest'
import ClaudeAppRow from '../../../../src/Modules/Claude/Renderer/ClaudeAppRow.vue'
import type { AppState } from '../../../../src/Modules/Claude/Renderer/ClaudeStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

type Row = ReturnType<typeof mountComponent<typeof ClaudeAppRow>>

const rowFor = (state: AppState, changes: { isBusy?: boolean; outcomeKey?: string } = {}): Row =>
  mountComponent(ClaudeAppRow, { labelKey: 'claude.settings.appCode', state, ...changes })

const statusOf = (row: Row): string => row.find('.app-status').textContent.trim()

describe('ClaudeAppRow', () => {
  it('names the app, and says when it is not on this computer', () => {
    const row = rowFor({ isAvailable: false, status: 'absent' })
    expect(row.find('.app-name').textContent).toBe('Claude Code')
    expect(statusOf(row)).toBe('Not found on this computer')
    expect(row.findAll('button')).toEqual([])
    expect(row.root.querySelectorAll('svg')).toHaveLength(0)
    expect(row.findAll('.app-result')).toEqual([])
  })

  it('marks a connected app with a check, and offers nothing', () => {
    const row = rowFor({ isAvailable: true, status: 'current' })
    expect(statusOf(row)).toBe('Connected')
    expect(row.find('.app-status').classList.contains('ok')).toBe(true)
    expect(row.root.querySelectorAll('.app-status svg.app-icon')).toHaveLength(1)
    expect(row.findAll('button')).toEqual([])
  })

  it('offers no fix for a settings file it could not read', () => {
    const row = rowFor({ isAvailable: true, status: 'unknown' })
    expect(statusOf(row)).toBe("Its settings file couldn't be read")
    expect(row.find('.app-status').classList.contains('ok')).toBe(false)
    expect(row.findAll('button')).toEqual([])
  })

  it.each([
    ['absent', 'Not connected', 'Connect'],
    ['stale', 'Set up for another copy of Diff Bro', 'Update']
  ] as const)('offers to connect an app that is %s', (status, said, offered) => {
    const row = rowFor({ isAvailable: true, status })
    expect(statusOf(row)).toBe(said)
    expect(row.find('button').textContent.trim()).toBe(offered)
    row.find('button').click()
    expect(row.emissions('connect')).toEqual([[]])
  })

  it('holds the button while connecting, and tells how the last attempt went', () => {
    const row = rowFor(
      { isAvailable: true, status: 'absent' },
      { isBusy: true, outcomeKey: 'claude.settings.failCli' }
    )
    expect(row.find('button', HTMLButtonElement).disabled).toBe(true)
    expect(row.find('.app-result').textContent).toBe(
      "Claude Code couldn't add it. Run the command below instead."
    )
  })
})
