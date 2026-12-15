import { describe, expect, it } from 'vitest'
import ClaudeSettingsPane from '../../../../src/App/RendererProcess/Claude/ClaudeSettingsPane.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

const HOUR = 3_600_000
const SCOPES = {
  snippets: true,
  diffs: true,
  compare: true,
  proposeSnippets: true,
  proposeDiffs: true
}

function claudeApi(copied: string[]): Partial<Window['api']> {
  return {
    claudeConnection: () =>
      Promise.resolve({
        ok: true,
        value: {
          isEnabled: true,
          scopes: SCOPES,
          hasKeyError: false,
          setup: { cli: 'claude mcp add diffbro', desktopJson: '{}' }
        }
      }),
    claudeApps: () =>
      Promise.resolve({
        ok: true,
        value: { code: { isAvailable: false, status: 'absent' }, desktop: null }
      }),
    claudeActivity: () =>
      Promise.resolve({
        ok: true,
        value: [{ when: Date.now() - 2 * HOUR, tool: 'list_snippets', touched: null }]
      }),
    copyText: (text): Promise<{ readonly ok: boolean }> => {
      copied.push(text)
      return Promise.resolve({ ok: true })
    }
  }
}

describe('ClaudeSettingsPane', () => {
  it('ages Claude’s activity and copies the setup through main', async () => {
    const copied: string[] = []
    const mounted = mountComponent(ClaudeSettingsPane, {}, { api: claudeApi(copied) })
    await mounted.settle()
    expect(mounted.find('.activity-age').textContent).toBe('2h')
    mounted.find('.setup-block button').click()
    await mounted.settle()
    expect(copied).toEqual(['claude mcp add diffbro'])
  })
})
