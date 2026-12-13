import { describe, expect, it } from 'vitest'
import { GitToolService } from '../../../../src/Modules/Merge/Application/GitToolService'
import { diffLauncherScript } from '../../../../src/Modules/Merge/Domain/GitTool/diffLauncherScript'
import { mergeLauncherScript } from '../../../../src/Modules/Merge/Domain/GitTool/mergeLauncherScript'

const PLACE = {
  diffLauncher: '/bin/diffbro-git',
  mergeLauncher: '/bin/diffbro-git-merge',
  executable: '/opt/diffbro',
  entry: null
}

interface World {
  isGitInstalled: boolean
  // The vector git refuses when it holds this word.
  refused: string | null
  readonly settings: Map<string, string>
  readonly scripts: Map<string, string>
  readonly foreign: Set<string>
  isUnwritable: boolean
  readonly ran: string[][]
}

const newWorld = (): World => ({
  isGitInstalled: true,
  refused: null,
  settings: new Map(),
  scripts: new Map(),
  foreign: new Set(),
  isUnwritable: false,
  ran: []
})

type Settings = Map<string, string>

const EDITS = new Map<string, (settings: Settings, key: string) => void>([
  ['--unset', (settings, key): void => void settings.delete(key)],
  [
    '--remove-section',
    (settings, key): void => {
      for (const held of [...settings.keys()].filter((name) => name.startsWith(`${key}.`))) {
        settings.delete(held)
      }
    }
  ]
])

// What `git config --global` prints for a vector, or null when it fails.
function configOutput({ settings }: World, vector: readonly string[]): string | null {
  const [flag, key] = [vector[2] ?? '', vector[3] ?? '']
  if (flag === '--get') return settings.get(key) ?? null
  const edit = EDITS.get(flag)
  if (edit) edit(settings, key)
  else settings.set(flag, key)
  return ''
}

function gitOver(world: World): ConstructorParameters<typeof GitToolService>[0]['configure'] {
  return (vector) => {
    world.ran.push([...vector])
    if (vector[0] === '--version') {
      return Promise.resolve({ isDone: world.isGitInstalled, output: 'git version 2' })
    }
    const isRefused = world.refused !== null && vector.includes(world.refused)
    const output = isRefused ? null : configOutput(world, vector)
    return Promise.resolve({ isDone: output !== null, output: output ?? '' })
  }
}

function toolOver(world: World): GitToolService {
  return new GitToolService({
    configure: gitOver(world),
    files: {
      isOccupied: (path) => world.foreign.has(path),
      keepScript: (path, script): void => {
        if (world.isUnwritable) throw new Error('EACCES')
        world.scripts.set(path, script)
      },
      removeOwn: (path): void => {
        if (world.isUnwritable) throw new Error('EPERM')
        if (!world.foreign.has(path)) world.scripts.delete(path)
      }
    },
    place: () => PLACE
  })
}

describe('GitToolService', () => {
  it('writes both launchers and points git at them', async () => {
    const world = newWorld()
    const tool = toolOver(world)
    expect(await tool.register()).toEqual({ ok: true, value: null })
    expect(Object.fromEntries(world.scripts)).toEqual({
      '/bin/diffbro-git': diffLauncherScript('/opt/diffbro'),
      '/bin/diffbro-git-merge': mergeLauncherScript('/opt/diffbro')
    })
    expect(Object.fromEntries(world.settings)).toEqual({
      'difftool.diffbro.cmd': '"/bin/diffbro-git" "$LOCAL" "$REMOTE" "$MERGED"',
      'mergetool.diffbro.cmd': '"/bin/diffbro-git-merge" "$LOCAL" "$REMOTE" "$MERGED"',
      'mergetool.diffbro.trustExitCode': 'true',
      'diff.tool': 'diffbro',
      'merge.tool': 'diffbro'
    })
    expect(await tool.status()).toEqual({
      isAvailable: true,
      isRegistered: true,
      target: '/bin/diffbro-git'
    })
  })

  it('writes nothing and configures nothing when git is not installed', async () => {
    const world = { ...newWorld(), isGitInstalled: false }
    expect(await toolOver(world).register()).toEqual({ ok: false, error: 'git-missing' })
    expect([world.scripts.size, world.settings.size]).toEqual([0, 0])
    expect(await toolOver(world).status()).toMatchObject({
      isAvailable: false,
      isRegistered: false
    })
  })

  it.each([['/bin/diffbro-git'], ['/bin/diffbro-git-merge']])(
    "leaves someone else's file at %s, and writes neither launcher",
    async (taken) => {
      const world = newWorld()
      world.foreign.add(taken)
      expect(await toolOver(world).register()).toEqual({ ok: false, error: 'occupied' })
      expect([world.scripts.size, world.settings.size]).toEqual([0, 0])
    }
  )

  it('says why a launcher could not be written', async () => {
    const world = { ...newWorld(), isUnwritable: true }
    expect(await toolOver(world).register()).toEqual({ ok: false, error: 'EACCES' })
    expect(world.settings.size).toBe(0)
  })

  it('stops at the first setting git refuses', async () => {
    const world = { ...newWorld(), refused: 'mergetool.diffbro.trustExitCode' }
    expect(await toolOver(world).register()).toEqual({ ok: false, error: 'git-refused' })
    expect([...world.settings.keys()]).toEqual(['difftool.diffbro.cmd', 'mergetool.diffbro.cmd'])
  })

  it('is not registered while git points somewhere else', async () => {
    const world = newWorld()
    world.settings.set('difftool.diffbro.cmd', '"/usr/bin/meld" "$LOCAL"')
    expect((await toolOver(world).status()).isRegistered).toBe(false)
    world.settings.delete('difftool.diffbro.cmd')
    expect((await toolOver(world).status()).isRegistered).toBe(false)
  })

  it('removes the launchers and the settings, and a default only while it names this app', async () => {
    const world = newWorld()
    const tool = toolOver(world)
    await tool.register()
    world.settings.set('diff.tool', 'meld')
    expect(await tool.unregister()).toEqual({ ok: true, value: null })
    expect(Object.fromEntries(world.settings)).toEqual({ 'diff.tool': 'meld' })
    expect(world.scripts.size).toBe(0)
  })

  it('says why a launcher could not be removed', async () => {
    const world = { ...newWorld(), isUnwritable: true }
    expect(await toolOver(world).unregister()).toEqual({ ok: false, error: 'EPERM' })
  })
})
