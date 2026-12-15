import { describe, expect, it } from 'vitest'
import { GitToolService } from '../../../../src/Modules/Merge/Application/GitToolService'
import { RevisionFileService } from '../../../../src/Modules/Merge/Application/RevisionFileService'
import type { MergePorts } from '../../../../src/Modules/Merge/Infrastructure/MergePorts'
import type { MergeServices } from '../../../../src/Modules/Merge/Infrastructure/MergeServices'
import { toolRoutes } from '../../../../src/Modules/Merge/Infrastructure/toolRoutes'
import { gitOver, newWorld, servicesOver } from '../Application/mergeWorld'

const PLACE = {
  diffLauncher: '/home/me/.local/bin/diffbro-git',
  mergeLauncher: '/home/me/.local/bin/diffbro-git-merge',
  executable: '/opt/diffbro',
  entry: null
}

interface Machine {
  isConfirmed: boolean
  readonly ran: string[][]
  readonly scripts: Set<string>
}

function servicesWith(machine: Machine): MergeServices {
  const tool = new GitToolService({
    configure: (vector): Promise<{ isDone: boolean; output: string }> => {
      machine.ran.push([...vector])
      return Promise.resolve({ isDone: true, output: '' })
    },
    files: {
      isOccupied: (): boolean => false,
      keepScript: (path): void => void machine.scripts.add(path),
      removeOwn: (path): void => void machine.scripts.delete(path)
    },
    place: (): typeof PLACE => PLACE
  })
  const world = newWorld()
  return { ...servicesOver(world), tool, revisions: new RevisionFileService(gitOver(world)) }
}

type Answer = (request: unknown) => Promise<unknown>
type Installing = ReturnType<MergePorts['installing']>

function routesOver(machine: Machine): Record<string, Answer> {
  const ports = {
    installing: (): Installing => ({
      home: '/home/me',
      platform: 'linux',
      executable: '',
      entry: null
    }),
    isRegisterConfirmed: (): Promise<boolean> => Promise.resolve(machine.isConfirmed),
    leftoversFolder: (): string => '/tmp'
  }
  const routes = toolRoutes(servicesWith(machine), ports)
  return Object.fromEntries(routes.map(({ channel, answer }) => [channel.name, answer]))
}

const answerOf = (routes: Record<string, Answer>, name: string): Answer =>
  routes[name] ?? ((): Promise<unknown> => Promise.reject(new Error(`no route ${name}`)))

const newMachine = (isConfirmed: boolean): Machine => ({
  isConfirmed,
  ran: [],
  scripts: new Set()
})

describe('the git tool channels', () => {
  it('answer what git says of the tool', async () => {
    const routes = routesOver(newMachine(true))
    expect(await answerOf(routes, 'git:toolStatus')({})).toEqual({
      ok: true,
      value: { isAvailable: true, isRegistered: false, target: PLACE.diffLauncher }
    })
  })

  it('put nothing outside the app when registering is not confirmed', async () => {
    const machine = newMachine(false)
    expect(await answerOf(routesOver(machine), 'git:register')({})).toEqual({
      ok: false,
      error: 'cancelled'
    })
    expect([machine.ran, [...machine.scripts]]).toEqual([[], []])
  })

  it('register once confirmed, and unregister', async () => {
    const machine = newMachine(true)
    const routes = routesOver(machine)
    expect(await answerOf(routes, 'git:register')({})).toEqual({ ok: true, value: null })
    expect([...machine.scripts]).toEqual([PLACE.diffLauncher, PLACE.mergeLauncher])
    expect(await answerOf(routes, 'git:unregister')({})).toEqual({ ok: true, value: null })
    expect(machine.scripts.size).toBe(0)
  })
})
