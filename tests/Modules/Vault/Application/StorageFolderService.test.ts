import { describe, expect, it } from 'vitest'
import { StorageFolderService } from '../../../../src/Modules/Vault/Application/StorageFolderService'
import type { FolderPorts } from '../../../../src/Modules/Vault/Application/FolderPorts'

interface World {
  folder: string
  picked: string | null
  pressed: number
  readonly questions: object[]
  readonly titles: string[]
  readonly moves: [string, boolean][]
  readonly handed: string[]
  readonly order: string[]
}

const newWorld = (): World => ({
  folder: '/profile',
  picked: null,
  pressed: 0,
  questions: [],
  titles: [],
  moves: [],
  handed: [],
  order: []
})

function portsOver(world: World): FolderPorts {
  return {
    storage: {
      folder: () => world.folder,
      profile: () => '/profile',
      fileAt: (name) => `${world.folder}/${name}`,
      moveTo: (folder, isSourceWinning): string => {
        world.moves.push([folder, isSourceWinning])
        world.order.push('move')
        Object.assign(world, { folder })
        return folder
      }
    },
    desktop: {
      pickFolder: (title): Promise<string | null> => {
        world.titles.push(title)
        return Promise.resolve(world.picked)
      },
      ask: (question): Promise<number> => {
        world.questions.push(question)
        return Promise.resolve(world.pressed)
      },
      openFolder: (path): void => void world.handed.push(`open ${path}`),
      selectFile: (path): void => void world.handed.push(`select ${path}`),
      relaunch: (): void => {
        world.handed.push('relaunch')
        world.order.push('relaunch')
      }
    },
    settleStores: async (): Promise<void> => {
      await Promise.resolve()
      world.order.push('settled')
    },
    translate: (key, named) => (named ? `${key} ${JSON.stringify(named)}` : key)
  }
}

describe('StorageFolderService', () => {
  it('says where the files are, and whether that is the profile', () => {
    const world = newWorld()
    const service = new StorageFolderService(portsOver(world))
    expect(service.location()).toEqual({ dir: '/profile', isDefault: true })
    world.folder = '/elsewhere'
    expect(service.location()).toEqual({ dir: '/elsewhere', isDefault: false })
  })

  it('moves nothing and asks nothing when the picker is closed', async () => {
    const world = newWorld()
    const service = new StorageFolderService(portsOver(world))
    expect(await service.choose()).toEqual({ ok: false, error: 'cancelled' })
    expect(world.titles).toEqual(['dialog.chooseDataFolder'])
    expect(world.questions).toEqual([])
    expect(world.moves).toEqual([])
  })

  it('asks before moving, naming the folder, and moves nothing on Cancel', async () => {
    const world = { ...newWorld(), picked: '/chosen', pressed: 1 }
    const service = new StorageFolderService(portsOver(world))
    expect(await service.choose()).toEqual({ ok: false, error: 'cancelled' })
    expect(world.questions).toEqual([
      {
        type: 'question',
        buttons: ['storageSettings.proceed', 'common.cancel'],
        defaultId: 0,
        cancelId: 1,
        message: 'storageSettings.restartTitle',
        detail: 'storageSettings.restartDetail {"dir":"/chosen"}'
      }
    ])
    expect(world.moves).toEqual([])
  })

  it('moves to the folder picked, keeping what is already there', async () => {
    const world = { ...newWorld(), picked: '/chosen' }
    const service = new StorageFolderService(portsOver(world))
    expect(await service.choose()).toEqual({ ok: true, value: { dir: '/chosen' } })
    expect(world.moves).toEqual([['/chosen', false]])
  })

  it('lets every save land before it moves the files or restarts', async () => {
    const world = { ...newWorld(), picked: '/chosen' }
    const service = new StorageFolderService(portsOver(world))
    await service.choose()
    await service.reset()
    await service.relaunch()
    expect(world.order).toEqual(['settled', 'move', 'settled', 'move', 'settled', 'relaunch'])
  })

  it('goes back to the profile only when confirmed, and then what is in use wins', async () => {
    const world = { ...newWorld(), folder: '/chosen', pressed: 1 }
    const service = new StorageFolderService(portsOver(world))
    expect(await service.reset()).toEqual({ ok: false, error: 'cancelled' })
    expect(world.moves).toEqual([])
    world.pressed = 0
    expect(await service.reset()).toEqual({ ok: true, value: { dir: '/profile' } })
    expect(world.moves).toEqual([['/profile', true]])
    expect(world.questions).toHaveLength(2)
  })

  it('opens the folder, selects a saved-items store file, and relaunches', async () => {
    const world = newWorld()
    const service = new StorageFolderService(portsOver(world))
    service.reveal()
    expect(service.revealStore('vault')).toEqual({ ok: true, value: null })
    expect(service.revealStore('snippets')).toEqual({ ok: true, value: null })
    await service.relaunch()
    expect(world.handed).toEqual([
      'open /profile',
      'select /profile/vault.json',
      'select /profile/snippets.json',
      'relaunch'
    ])
  })

  it.each(['settings', 'trusted-keys', '../vault', '/etc/passwd', '', null, ['vault']])(
    'selects nothing for %j',
    (name) => {
      const world = newWorld()
      const service = new StorageFolderService(portsOver(world))
      expect(service.revealStore(name)).toEqual({ ok: false, error: 'unknown-store' })
      expect(world.handed).toEqual([])
    }
  )
})
