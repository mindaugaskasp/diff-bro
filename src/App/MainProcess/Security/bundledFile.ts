import { isAbsolute, join, normalize, relative } from 'node:path'
import { BUNDLE_SCHEME } from './bundleScheme'

const TYPES: ReadonlyMap<string, string> = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.json', 'application/json'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.ico', 'image/x-icon'],
  ['.ttf', 'font/ttf'],
  ['.woff', 'font/woff'],
  ['.woff2', 'font/woff2'],
  ['.wasm', 'application/wasm']
])

const extensionOf = (path: string): string => path.slice(path.lastIndexOf('.')).toLowerCase()

// Null for an escape that is no UTF-8: decodeURIComponent throws on one.
function decodedPath(pathname: string): string | null {
  try {
    return decodeURIComponent(pathname)
  } catch {
    return null
  }
}

// Where a pathname lands under the root, or null for one that climbs out.
function pathInside(root: string, pathname: string): string | null {
  const named = decodedPath(pathname)
  if (named === null) return null
  const path = normalize(join(root, named))
  const inside = relative(root, path)
  return inside === '' || inside.startsWith('..') || isAbsolute(inside) ? null : path
}

// The bundle's file a request names, and what it is served as; null for any
// other origin, a path that climbs out of the bundle, or a kind it never ships.
export function bundledFile(url: string, root: string): { path: string; type: string } | null {
  const asked = new URL(url)
  // Node gives a scheme it does not know no origin, so the two halves are compared.
  if (`${asked.protocol}//${asked.host}` !== BUNDLE_SCHEME.origin) return null
  const path = pathInside(root, asked.pathname)
  if (path === null) return null
  const type = TYPES.get(extensionOf(path))
  return type === undefined ? null : { path, type }
}
