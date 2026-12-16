import { describe, expect, it } from 'vitest'
import GitToolSettings from '../../../../../src/Modules/Settings/Renderer/Components/GitToolSettings.vue'
import type { GitTool, GitToolStatus } from '../../../../../src/Modules/Settings/Renderer/GitTool'
import { err } from '../../../../../src/Shared/Kernel/err'
import { ok } from '../../../../../src/Shared/Kernel/ok'
import type { Result } from '../../../../../src/Shared/Kernel/Result'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'

const REGISTERED_HINT = 'A merge opens its two conflicting versions'

function gitAnswering(
  status: GitToolStatus | null,
  answer: Result<null, string> = ok(null)
): { tool: GitTool; turns: boolean[] } {
  const held = { status }
  const turns: boolean[] = []
  return {
    turns,
    tool: {
      status: async () => Promise.resolve(held.status),
      turn: async (isOn): Promise<Result<null, string>> => {
        turns.push(isOn)
        if (answer.ok && held.status) held.status = { ...held.status, isRegistered: isOn }
        return Promise.resolve(answer)
      }
    }
  }
}

describe('GitToolSettings', () => {
  it('shows nothing to switch until main has said where git is', () => {
    const settings = mountComponent(GitToolSettings, { tool: gitAnswering(null).tool })
    expect(settings.findAll('input')).toHaveLength(0)
    expect(settings.findAll('p.setting-note')).toHaveLength(0)
    expect(settings.findAll('.dialog-note code').map((code) => code.textContent)).toEqual([
      'git difftool',
      'git mergetool'
    ])
  })

  it('says git is not on the PATH where main found none', async () => {
    const tool = gitAnswering({ isAvailable: false, isRegistered: false }).tool
    const settings = mountComponent(GitToolSettings, { tool })
    await settings.settle()
    expect(settings.findAll('input')).toHaveLength(0)
    expect(settings.find('p.setting-note').textContent).toBe(
      'git isn’t on your PATH, so there is nothing to register.'
    )
  })

  it('registers the app with git, and says what a merge then does', async () => {
    const git = gitAnswering({ isAvailable: true, isRegistered: false })
    const settings = mountComponent(GitToolSettings, { tool: git.tool })
    await settings.settle()
    const box = settings.find('input[type="checkbox"]', HTMLInputElement)
    expect(box.checked).toBe(false)
    box.click()
    await settings.settle()
    expect(git.turns).toEqual([true])
    expect(box.checked).toBe(true)
    expect(settings.find('p.setting-note').textContent).toContain(REGISTERED_HINT)
  })

  it('names a refusal main could name, and leaves the switch as git has it', async () => {
    const git = gitAnswering({ isAvailable: true, isRegistered: true }, err('git-refused'))
    const settings = mountComponent(GitToolSettings, { tool: git.tool })
    await settings.settle()
    settings.find('input[type="checkbox"]').click()
    await settings.settle()
    expect(settings.findAll('p.setting-note').map((hint) => hint.textContent.trim())).toEqual([
      expect.stringContaining(REGISTERED_HINT),
      'git refused the configuration.'
    ])
  })
})
