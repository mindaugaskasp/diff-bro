import { protocol } from 'electron'
import { readFile } from 'node:fs/promises'
import { BUNDLE_SCHEME } from './bundleScheme'
import { bundledFile } from './bundledFile'

const NOT_FOUND = 404

async function answerFor(url: string, root: string): Promise<Response> {
  const file = bundledFile(url, root)
  if (file === null) return new Response(null, { status: NOT_FOUND })
  try {
    return new Response(await readFile(file.path), { headers: { 'content-type': file.type } })
  } catch {
    return new Response(null, { status: NOT_FOUND })
  }
}

// The renderer's own files, read from the bundle folder alone.
export function serveBundle(root: string): void {
  protocol.handle(BUNDLE_SCHEME.name, async (request) => answerFor(request.url, root))
}
