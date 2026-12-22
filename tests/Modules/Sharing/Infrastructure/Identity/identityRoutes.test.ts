import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ownFingerprintChannel } from '../../../../../src/Modules/Sharing/Contract/OwnFingerprintChannel'
import { ownKeyLabelChannel } from '../../../../../src/Modules/Sharing/Contract/OwnKeyLabelChannel'
import type { SharingPorts } from '../../../../../src/Modules/Sharing/Infrastructure/Wiring/SharingPorts'
import { startSharing } from '../../../../../src/Modules/Sharing/Infrastructure/Wiring/startSharing'
import type { Route } from '../../../../../src/Shared/Ipc/route'
import { err } from '../../../../../src/Shared/Kernel/err'
import { removeFolder, temporaryFolder } from '../temporaryFolder'

const refuseCall = (): never => {
  throw new Error('not part of this test')
}

let folder = ''

function portsOver(storage: string): SharingPorts {
  return {
    fileAt: (name) => join(storage, name),
    keychain: {
      isAvailable: () => true,
      wrap: (text) => Buffer.from(text),
      unwrap: (wrapped) => Buffer.from(wrapped).toString()
    },
    desktop: {
      pickFile: refuseCall,
      saveFile: refuseCall,
      clipboardText: refuseCall,
      copyText: refuseCall,
      canRead: () => false,
      isConfirmed: refuseCall
    },
    addresses: { isValid: () => true, normalizedEmail: String },
    archive: {
      sealConfig: refuseCall,
      openConfig: () => Promise.resolve(err('refused')),
      zipArchive: refuseCall
    },
    translate: (key) => key
  }
}

function routeOf(routes: readonly Route[], name: string): Route {
  const found = routes.find((candidate) => candidate.channel.name === name)
  if (!found) throw new Error(`no route answers ${name}`)
  return found
}

beforeEach(() => {
  folder = temporaryFolder()
})

afterEach(() => {
  removeFolder(folder)
})

describe('the own-key routes', () => {
  it('make the identity on first ask, and answer with its public half', async () => {
    const { routes } = startSharing(portsOver(folder))
    const answer = await routeOf(routes, ownFingerprintChannel.name).answer({})
    expect(Reflect.get(Object(answer), 'ok')).toBe(true)
    expect(Reflect.get(Object(answer), 'value')).toMatch(/^[0-9a-f]{32}$/)
  })

  it('answer nothing, quietly, while the identity will not load', async () => {
    mkdirSync(join(folder, 'identity.key'))
    const { routes } = startSharing(portsOver(folder))
    await expect(routeOf(routes, ownFingerprintChannel.name).answer({})).resolves.toEqual({
      ok: true,
      value: null
    })
  })

  it('pass on a fault that is not about the identity being unavailable', async () => {
    const { routes } = startSharing(portsOver(join(folder, 'not-made')))
    await expect(routeOf(routes, ownKeyLabelChannel.name).answer({})).rejects.toThrow('ENOENT')
  })
})
