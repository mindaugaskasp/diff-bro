import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'

type Handler = (request: { url: string }) => Promise<Response>

const world: { scheme: string; handler: Handler | null; privileged: unknown[] } = vi.hoisted(
  () => ({ scheme: '', handler: null, privileged: [] })
)

vi.mock('electron', () => ({
  protocol: {
    handle: (scheme: string, handler: Handler): void => {
      Object.assign(world, { scheme, handler })
    },
    registerSchemesAsPrivileged: (schemes: unknown[]): void => {
      world.privileged.push(...schemes)
    }
  }
}))

const { serveBundle } = await import('../../../../src/App/MainProcess/Security/serveBundle')
const { registerBundleScheme } =
  await import('../../../../src/App/MainProcess/Security/registerBundleScheme')

const root = mkdtempSync(join(tmpdir(), 'diffbro-bundle-'))
mkdirSync(join(root, 'assets'))
writeFileSync(join(root, 'index.html'), '<title>page</title>')
mkdirSync(join(root, 'assets', 'folder.js'))

afterAll(() => {
  rmSync(root, { recursive: true, force: true })
})

async function answerTo(
  url: string
): Promise<{ status: number; type: string | null; body: string }> {
  const answer = (await world.handler?.({ url })) ?? new Response(null, { status: 599 })
  return {
    status: answer.status,
    type: answer.headers.get('content-type'),
    body: await answer.text()
  }
}

describe('the bundle scheme', () => {
  it('is registered as a standard, secure scheme before the app is ready', () => {
    registerBundleScheme()
    expect(world.privileged).toEqual([
      {
        scheme: 'diffbro',
        privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true }
      }
    ])
  })

  it('serves the bundle’s own files, typed, and nothing else', async () => {
    serveBundle(root)
    expect(world.scheme).toBe('diffbro')
    expect(await answerTo('diffbro://bundle/index.html')).toEqual({
      status: 200,
      type: 'text/html; charset=utf-8',
      body: '<title>page</title>'
    })
    expect((await answerTo('diffbro://bundle/../../etc/hosts')).status).toBe(404)
    expect((await answerTo('diffbro://bundle/missing.js')).status).toBe(404)
    expect((await answerTo('diffbro://bundle/assets/folder.js')).status).toBe(404)
  })
})
