import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import type { Result } from '../../../../src/Shared/Kernel/Result'
import type { GitTool, GitToolStatus } from '../../../../src/Modules/Settings/Renderer/GitTool'
import { useGitToolSwitch } from '../../../../src/Modules/Settings/Renderer/useGitToolSwitch'
import { mountedIn } from '../../../Shared/Ui/mountedIn'

const settle = async (): Promise<void> => {
  await nextTick()
  await Promise.resolve()
}

function toolAnswering(turned: Result<null, string>): { tool: GitTool; asked: boolean[] } {
  const asked: boolean[] = []
  const state: { status: GitToolStatus } = { status: { isAvailable: true, isRegistered: false } }
  const tool: GitTool = {
    status: async () => Promise.resolve(state.status),
    turn: async (isOn) => {
      asked.push(isOn)
      if (turned.ok) state.status = { isAvailable: true, isRegistered: isOn }
      return Promise.resolve(turned)
    }
  }
  return { tool, asked }
}

describe('Diff Bro as git’s difftool and mergetool', () => {
  it('shows what main says on mount', async () => {
    const { tool } = toolAnswering({ ok: true, value: null })
    const { answer, unmount } = mountedIn(() => useGitToolSwitch(tool))
    expect(answer.status.value).toBeNull()
    await settle()
    expect(answer.status.value).toEqual({ isAvailable: true, isRegistered: false })
    unmount()
  })

  it('registers and unregisters, asking main again after each', async () => {
    const { tool, asked } = toolAnswering({ ok: true, value: null })
    const { answer, unmount } = mountedIn(() => useGitToolSwitch(tool))
    await answer.toggle(true)
    expect(answer.status.value?.isRegistered).toBe(true)
    await answer.toggle(false)
    expect(answer.status.value?.isRegistered).toBe(false)
    expect(asked).toEqual([true, false])
    expect(answer.isBusy.value).toBe(false)
    expect(answer.error.value).toBe('')
    unmount()
  })

  it('says a refusal main can name in the catalogue’s words', async () => {
    const { tool } = toolAnswering({ ok: false, error: 'git-missing' })
    const { answer, unmount } = mountedIn(() => useGitToolSwitch(tool))
    await answer.toggle(true)
    expect(answer.error.value).toBe('git is not on your PATH.')
    unmount()
  })

  it('says nothing when the person cancelled', async () => {
    const { tool } = toolAnswering({ ok: false, error: 'cancelled' })
    const { answer, unmount } = mountedIn(() => useGitToolSwitch(tool))
    await answer.toggle(true)
    expect(answer.error.value).toBe('')
    unmount()
  })

  it('passes the system’s own message on, and clears it on the next try', async () => {
    const { tool } = toolAnswering({ ok: false, error: 'EACCES: permission denied' })
    const { answer, unmount } = mountedIn(() => useGitToolSwitch(tool))
    await answer.toggle(true)
    expect(answer.error.value).toBe('EACCES: permission denied')
    const fixed = toolAnswering({ ok: true, value: null })
    const retried = mountedIn(() => useGitToolSwitch(fixed.tool))
    await retried.answer.toggle(true)
    expect(retried.answer.error.value).toBe('')
    retried.unmount()
    unmount()
  })
})
