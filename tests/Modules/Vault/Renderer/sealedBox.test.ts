import { describe, expect, it } from 'vitest'
import type { VaultClient } from '../../../../src/Modules/Vault/Contract/VaultClient'
import type { SavedDiff } from '../../../../src/Modules/Vault/Domain/SavedDiff'
import { openedText } from '../../../../src/Modules/Vault/Renderer/openedText'
import { sealedBox } from '../../../../src/Modules/Vault/Renderer/sealedBox'

const refusing = (): Promise<never> => Promise.reject(new Error('bad-request: vault'))

const BOX = { iv: 'AAAA', ['data']: 'BBBB' }
const diff: SavedDiff = {
  id: 'd1',
  name: 'one',
  createdAt: 5,
  expiresAt: 9,
  from: 'Ana',
  order: 0,
  format: null,
  ['favorite']: false,
  tags: [],
  sharedTo: [],
  ...BOX
}

type Sealed = Awaited<ReturnType<VaultClient['sealText']>>
type Opened = Awaited<ReturnType<VaultClient['openText']>>

// A client whose two channels answer as given, recording what was sent.
function clientAnswering(answers: {
  sealAnswer?: () => Promise<Sealed>
  openAnswer?: () => Promise<Opened>
}): { client: VaultClient; sent: unknown[] } {
  const sent: unknown[] = []
  const client: VaultClient = {
    sealText: (request) => {
      sent.push(request)
      return (answers.sealAnswer ?? refusing)()
    },
    openText: (request) => {
      sent.push(request)
      return (answers.openAnswer ?? refusing)()
    }
  }
  return { client, sent }
}

describe('sealedBox', () => {
  it('sends the content as JSON, bound to what it is given', async () => {
    const { client, sent } = clientAnswering({
      sealAnswer: () => Promise.resolve({ ok: true, value: BOX })
    })
    await expect(sealedBox(client, { left: 'a' }, 'd1|5|9|')).resolves.toEqual({
      ok: true,
      value: BOX
    })
    expect(sent).toEqual([{ plaintext: '{"left":"a"}', aad: 'd1|5|9|' }])
  })

  it('answers a request main refuses as an error, never a rejection', async () => {
    const { client } = clientAnswering({})
    await expect(sealedBox(client, {}, 'bound')).resolves.toEqual({
      ok: false,
      error: 'bad-request'
    })
  })
})

describe('openedText', () => {
  it('sends the diff’s box, bound to its id, both times and its sender', async () => {
    const { client, sent } = clientAnswering({
      openAnswer: () => Promise.resolve({ ok: true, value: 'text' })
    })
    await expect(openedText(client, diff)).resolves.toEqual({ ok: true, value: 'text' })
    expect(sent).toEqual([{ box: BOX, aad: 'd1|5|9|Ana' }])
  })

  it('answers a request main refuses as an error, never a rejection', async () => {
    const { client } = clientAnswering({})
    await expect(openedText(client, diff)).resolves.toEqual({ ok: false, error: 'bad-request' })
  })
})
