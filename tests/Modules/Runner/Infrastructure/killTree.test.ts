import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Child } from '../../../../src/Modules/Runner/Infrastructure/ChildProcesses'
import { killTree } from '../../../../src/Modules/Runner/Infrastructure/killTree'

function childWith(pid: number | undefined): Child & { kills: string[] } {
  const kills: string[] = []
  const inert = { setEncoding: (): void => undefined, on: (): void => undefined }
  return {
    pid,
    kills,
    kill: (signal): number => kills.push(signal),
    stdin: { on: (): void => undefined, end: (): void => undefined },
    stdout: inert,
    stderr: inert,
    on: (): void => undefined
  }
}

const posix = {
  platform: 'linux',
  spawn: (): never => {
    throw new Error('no taskkill on POSIX')
  },
  hasExited: false
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('killTree', () => {
  // A group id of zero is the caller's own group: the app would kill itself.
  it.each([[undefined], [0], [-1]])(
    'never signals a process group for a child whose pid is %j',
    (pid) => {
      const signalled = vi.spyOn(process, 'kill').mockImplementation(() => true)
      const child = childWith(pid)
      killTree(child, posix)
      expect(signalled).not.toHaveBeenCalled()
      expect(child.kills).toEqual(['SIGKILL'])
    }
  )

  it('signals the group of a started child, and the child alone when that fails', () => {
    const signalled = vi.spyOn(process, 'kill').mockImplementation(() => true)
    const child = childWith(4321)
    killTree(child, posix)
    expect(signalled.mock.calls).toEqual([[-4321, 'SIGKILL']])
    expect(child.kills).toEqual([])
    signalled.mockImplementation(() => {
      throw new Error('ESRCH')
    })
    killTree(child, posix)
    expect(child.kills).toEqual(['SIGKILL'])
  })
})
