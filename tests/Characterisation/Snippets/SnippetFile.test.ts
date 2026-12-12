import { mkdtempSync, readFileSync, rmSync, truncateSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { type SnippetFiles, fieldNamesOf, newSigner, openSnippetFiles } from './fileSubject'

const PASSPHRASE = 'correct horse battery'
const BUNDLE = {
  tags: { ops: { color: '#e9687e' } },
  snippets: [
    {
      name: 'Restart api',
      content: 'kubectl rollout restart deploy/api',
      language: 'shell',
      tags: ['ops']
    },
    { name: 'Query', content: 'select 1', language: 'sql', tags: [] }
  ]
}
const OVER_THE_CAP = 64 * 1024 * 1024 + 1

let folder = ''
let files: SnippetFiles

const pathOf = (name: string): string => join(folder, name)

async function exportedTo(name: string): Promise<string> {
  files.script.savePath = pathOf(name)
  await files.exportSnippets(BUNDLE, PASSPHRASE)
  return pathOf(name)
}

beforeEach(async () => {
  folder = mkdtempSync(join(tmpdir(), 'diffbro-snippet-file-'))
  files = await openSnippetFiles()
})

afterEach(() => {
  rmSync(folder, { recursive: true, force: true })
})

describe('exporting snippets to a file', () => {
  it.each([
    ['no passphrase', BUNDLE, ''],
    ['a passphrase that is not text', BUNDLE, 42],
    ['no bundle', null, PASSPHRASE],
    ['a bundle that is not an object', 'snippets', PASSPHRASE]
  ])('refuses %s as a bad request, before any dialog', async (_what, bundle, passphrase) => {
    files.script.savePath = pathOf('out.diffbrosnip')
    expect(await files.exportSnippets(bundle, passphrase)).toEqual({ refusal: 'bad-request' })
    expect(files.script.dialogs).toEqual([])
  })

  it('says the identity is unavailable before asking where to save', async () => {
    files.script.isIdentityLocked = true
    files.script.savePath = pathOf('out.diffbrosnip')
    expect(await files.exportSnippets(BUNDLE, PASSPHRASE)).toEqual({
      refusal: 'identity-unavailable'
    })
    expect(files.script.dialogs).toEqual([])
  })

  it('writes nothing when the dialog is closed', async () => {
    expect(await files.exportSnippets(BUNDLE, PASSPHRASE)).toEqual({ isCancelled: true })
  })

  it('asks where to save under the name given, made safe for a file', async () => {
    await files.exportSnippets(BUNDLE, PASSPHRASE, 'ops / db:prod')
    expect(files.script.dialogs).toEqual([
      {
        title: 'Export snippets',
        defaultPath: 'ops_db_prod.diffbrosnip',
        filters: [{ name: 'Diff Bro snippets', extensions: ['diffbrosnip'] }]
      }
    ])
  })

  it.each([[undefined], [''], [7]])(
    'names the file diffbro-snippets when given %j',
    async (name) => {
      await files.exportSnippets(BUNDLE, PASSPHRASE, name)
      expect(files.script.dialogs[0]).toMatchObject({ defaultPath: 'diffbro-snippets.diffbrosnip' })
    }
  )

  it('answers the path it wrote, and the file is indented JSON with nothing readable in it', async () => {
    files.script.savePath = pathOf('out.diffbrosnip')
    expect(await files.exportSnippets(BUNDLE, PASSPHRASE)).toEqual({
      path: pathOf('out.diffbrosnip')
    })
    const text = readFileSync(pathOf('out.diffbrosnip'), 'utf8')
    const parsed: unknown = JSON.parse(text)
    expect(text).toBe(JSON.stringify(parsed, null, 2))
    expect(fieldNamesOf(text)).toEqual(['ciphertext', 'format', 'iv', 'kdf', 'salt', 'tag'])
    expect(text).not.toContain('kubectl')
  })
})

describe('importing snippets from a file', () => {
  it.each([[''], [undefined], [42]])(
    'says the passphrase is wrong for %j, before any dialog',
    async (passphrase) => {
      files.script.openPath = pathOf('in.diffbrosnip')
      expect(await files.importSnippets(passphrase)).toEqual({ refusal: 'wrong-passphrase' })
      expect(files.script.dialogs).toEqual([])
    }
  )

  it('asks for one snippet file, and opens nothing when the dialog is closed', async () => {
    expect(await files.importSnippets(PASSPHRASE)).toEqual({ isCancelled: true })
    expect(files.script.dialogs).toEqual([
      {
        title: 'Import snippets',
        properties: ['openFile'],
        filters: [{ name: 'Diff Bro snippets', extensions: ['diffbrosnip'] }]
      }
    ])
  })

  it('opens what it exported: the bundle, and no signer when its key is not trusted', async () => {
    files.script.openPath = await exportedTo('out.diffbrosnip')
    expect(await files.importSnippets(PASSPHRASE)).toEqual({ bundle: BUNDLE, signer: null })
  })

  it('names the signer by the key that signed, when that key is trusted', async () => {
    files.script.openPath = await exportedTo('out.diffbrosnip')
    files.script.trusted = [newSigner('someone-else').pub, files.ownKey()]
    expect(await files.importSnippets(PASSPHRASE)).toMatchObject({ signer: 'this-machine' })
  })

  it('does not open under another passphrase', async () => {
    files.script.openPath = await exportedTo('out.diffbrosnip')
    expect(await files.importSnippets('correct horse batterz')).toEqual({
      refusal: 'wrong-passphrase'
    })
  })

  it.each([
    ['a file that is not there', null],
    ['text that is not JSON', 'kubectl rollout restart'],
    ['JSON that is not a snippet file', '{"format":"other"}'],
    ['JSON that is no object', 'null']
  ])('says %s is not a snippet file', async (_what, contents) => {
    files.script.openPath = pathOf('in.diffbrosnip')
    if (contents !== null) writeFileSync(files.script.openPath, contents)
    expect(await files.importSnippets(PASSPHRASE)).toEqual({ refusal: 'not-a-snippet-file' })
  })

  it('refuses a file over the size cap without reading it', async () => {
    files.script.openPath = await exportedTo('big.diffbrosnip')
    truncateSync(files.script.openPath, OVER_THE_CAP)
    expect(await files.importSnippets(PASSPHRASE)).toEqual({ refusal: 'not-a-snippet-file' })
  })

  it('opens a file exactly at the size cap as far as its contents allow', async () => {
    files.script.openPath = pathOf('edge.diffbrosnip')
    writeFileSync(files.script.openPath, '{"format":"other"}')
    truncateSync(files.script.openPath, OVER_THE_CAP - 1)
    expect(await files.importSnippets(PASSPHRASE)).toEqual({ refusal: 'not-a-snippet-file' })
  })
})
