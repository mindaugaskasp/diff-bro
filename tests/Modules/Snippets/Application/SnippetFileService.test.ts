import { describe, expect, it } from 'vitest'
import type { FileKind } from '../../../../src/Modules/Snippets/Application/Ports/SnippetDesk'
import type { OpenedBundle } from '../../../../src/Modules/Snippets/Application/Ports/SnippetSealing'
import { SnippetFileService } from '../../../../src/Modules/Snippets/Application/SnippetFileService'
import { MAX_SNIPPET_FILE_BYTES } from '../../../../src/Modules/Snippets/Domain/SnippetFile/maxSnippetFileBytes'
import { err } from '../../../../src/Shared/Kernel/err'
import { ok } from '../../../../src/Shared/Kernel/ok'

const BUNDLE = { snippets: [{ name: 'one', content: 'x' }], tags: {} }

interface World {
  isSignerReady: boolean
  savePath: string | null
  openPath: string | null
  opened: OpenedBundle
  readonly disk: Map<string, string>
  readonly sizes: Map<string, number>
  readonly dialogs: FileKind[]
  readonly sealed: [bundle: object, passphrase: string][]
  readonly opens: [file: unknown, passphrase: string][]
  readonly reads: string[]
}

function newWorld(): World {
  return {
    isSignerReady: true,
    savePath: '/out/file.diffbrosnip',
    openPath: '/in/file.diffbrosnip',
    opened: { bundle: BUNDLE, signer: 'fp' },
    disk: new Map(),
    sizes: new Map(),
    dialogs: [],
    sealed: [],
    opens: [],
    reads: []
  }
}

function serviceOver(world: World): SnippetFileService {
  const shown = (kind: FileKind, path: string | null): Promise<string | null> => {
    world.dialogs.push(kind)
    return Promise.resolve(path)
  }
  return new SnippetFileService({
    desk: {
      pickFile: (kind) => shown(kind, world.openPath),
      saveFile: (kind) => shown(kind, world.savePath)
    },
    files: {
      sizeOf: (path): Promise<number> => {
        const text = world.disk.get(path)
        if (text === undefined) return Promise.reject(new Error('ENOENT'))
        return Promise.resolve(world.sizes.get(path) ?? text.length)
      },
      textAt: (path): Promise<string> => {
        world.reads.push(path)
        return Promise.resolve(world.disk.get(path) ?? '')
      },
      keepText: (path, text): Promise<void> => {
        world.disk.set(path, text)
        return Promise.resolve()
      }
    },
    sealing: {
      isSignerReady: () => Promise.resolve(world.isSignerReady),
      seal: (bundle, passphrase): Promise<unknown> => {
        world.sealed.push([bundle, passphrase])
        return Promise.resolve({ format: 'sealed', of: passphrase })
      },
      open: (file, passphrase): Promise<OpenedBundle> => {
        world.opens.push([file, passphrase])
        return Promise.resolve(world.opened)
      }
    },
    translate: (key) => `t:${key}`
  })
}

describe('SnippetFileService.exportBundle', () => {
  it.each([
    [{ bundle: BUNDLE, passphrase: '' }],
    [{ bundle: BUNDLE, passphrase: 42 }],
    [{ bundle: BUNDLE, passphrase: 'seven77' }],
    [{ bundle: BUNDLE }],
    [{ bundle: null, passphrase: 'eight888' }],
    [{ bundle: 'text', passphrase: 'eight888' }],
    [{ passphrase: 'eight888' }]
  ])('refuses %j before the signer or a dialog is asked', async (asked) => {
    const world = newWorld()
    world.isSignerReady = false
    expect(await serviceOver(world).exportBundle(asked)).toEqual(err('bad-request'))
    expect(world.dialogs).toEqual([])
  })

  it('says the identity is unavailable before any dialog', async () => {
    const world = newWorld()
    world.isSignerReady = false
    const answer = await serviceOver(world).exportBundle({ bundle: BUNDLE, passphrase: 'eight888' })
    expect(answer).toEqual(err('identity-unavailable'))
    expect(world.dialogs).toEqual([])
  })

  it('asks where to save under a safe name, and seals nothing when the dialog is closed', async () => {
    const world = newWorld()
    world.savePath = null
    const asked = { bundle: BUNDLE, passphrase: 'eight888', defaultName: 'my tag' }
    expect(await serviceOver(world).exportBundle(asked)).toEqual(err('cancelled'))
    expect(world.dialogs).toEqual([
      {
        title: 't:dialog.exportSnippets',
        filterName: 't:fileFilter.snippets',
        extension: 'diffbrosnip',
        defaultName: 'my_tag.diffbrosnip'
      }
    ])
    expect(world.sealed).toEqual([])
    expect(world.disk.size).toBe(0)
  })

  it('seals the bundle under the passphrase and keeps it as indented JSON at the path picked', async () => {
    const world = newWorld()
    const answer = await serviceOver(world).exportBundle({ bundle: BUNDLE, passphrase: 'eight888' })
    expect(answer).toEqual(ok({ path: '/out/file.diffbrosnip' }))
    expect(world.sealed).toEqual([[BUNDLE, 'eight888']])
    expect(world.disk.get('/out/file.diffbrosnip')).toBe(
      '{\n  "format": "sealed",\n  "of": "eight888"\n}'
    )
  })
})

describe('SnippetFileService.importBundle', () => {
  it.each([[''], [undefined], [42]])(
    'says %j is the wrong passphrase, before any dialog',
    async (given) => {
      const world = newWorld()
      expect(await serviceOver(world).importBundle(given)).toEqual(err('wrong-passphrase'))
      expect(world.dialogs).toEqual([])
    }
  )

  it('asks for a snippet file, and opens nothing when the dialog is closed', async () => {
    const world = newWorld()
    world.openPath = null
    expect(await serviceOver(world).importBundle('pw')).toEqual(err('cancelled'))
    expect(world.dialogs).toEqual([
      {
        title: 't:dialog.importSnippets',
        filterName: 't:fileFilter.snippets',
        extension: 'diffbrosnip'
      }
    ])
    expect(world.opens).toEqual([])
  })

  it('hands the parsed file and the passphrase to the sealing, and answers what it opened', async () => {
    const world = newWorld()
    world.disk.set('/in/file.diffbrosnip', '{"format":"x"}')
    expect(await serviceOver(world).importBundle('pw')).toEqual(
      ok({ bundle: BUNDLE, signer: 'fp' })
    )
    expect(world.opens).toEqual([[{ format: 'x' }, 'pw']])
  })

  it('hands on JSON that is no object: the sealing is what refuses it', async () => {
    const world = newWorld()
    world.disk.set('/in/file.diffbrosnip', 'null')
    world.opened = { error: 'not-a-snippet-file' }
    expect(await serviceOver(world).importBundle('pw')).toEqual(err('not-a-snippet-file'))
    expect(world.opens).toEqual([[null, 'pw']])
  })

  it('answers only the bundle and its signer, whatever else the sealing told', async () => {
    const world = newWorld()
    world.disk.set('/in/file.diffbrosnip', '{}')
    const told = { ok: true, bundle: BUNDLE, signer: null }
    world.opened = told
    expect(await serviceOver(world).importBundle('pw')).toEqual(
      ok({ bundle: BUNDLE, signer: null })
    )
  })

  it("answers the sealing's refusal as it is", async () => {
    const world = newWorld()
    world.disk.set('/in/file.diffbrosnip', '{}')
    world.opened = { error: 'bad-signature' }
    expect(await serviceOver(world).importBundle('pw')).toEqual(err('bad-signature'))
  })

  it.each([
    ['is missing', null],
    ['is not JSON', 'kubectl']
  ])('says a file that %s is not a snippet file, and opens nothing', async (_what, text) => {
    const world = newWorld()
    if (text !== null) world.disk.set('/in/file.diffbrosnip', text)
    expect(await serviceOver(world).importBundle('pw')).toEqual(err('not-a-snippet-file'))
    expect(world.opens).toEqual([])
  })

  it('refuses a file over the cap without reading it, and reads one exactly at it', async () => {
    const world = newWorld()
    world.disk.set('/in/file.diffbrosnip', '{}')
    world.sizes.set('/in/file.diffbrosnip', MAX_SNIPPET_FILE_BYTES + 1)
    expect(await serviceOver(world).importBundle('pw')).toEqual(err('not-a-snippet-file'))
    expect(world.reads).toEqual([])
    world.sizes.set('/in/file.diffbrosnip', MAX_SNIPPET_FILE_BYTES)
    expect(await serviceOver(world).importBundle('pw')).toEqual(
      ok({ bundle: BUNDLE, signer: 'fp' })
    )
    expect(world.reads).toEqual(['/in/file.diffbrosnip'])
  })
})
