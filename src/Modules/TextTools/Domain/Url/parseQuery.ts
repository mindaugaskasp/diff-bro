import type { QueryParam } from './QueryParam'

export interface Query {
  // Everything before the question mark.
  readonly stem: string
  readonly params: QueryParam[]
}

function decodedOrAsTyped(part: string): string {
  try {
    return decodeURIComponent(part.replaceAll('+', ' '))
  } catch {
    return part
  }
}

function paramOf(pair: string): QueryParam {
  const equals = pair.indexOf('=')
  if (equals === -1) return { key: decodedOrAsTyped(pair), text: '' }
  return {
    key: decodedOrAsTyped(pair.slice(0, equals)),
    text: decodedOrAsTyped(pair.slice(equals + 1))
  }
}

function withoutFragment(afterMark: string): string {
  const hash = afterMark.indexOf('#')
  return hash === -1 ? afterMark : afterMark.slice(0, hash)
}

export function parseQuery(url: string): Query {
  const mark = url.indexOf('?')
  if (mark === -1) return { stem: url, params: [] }
  const query = withoutFragment(url.slice(mark + 1))
  const params = query === '' ? [] : query.split('&').map(paramOf)
  return { stem: url.slice(0, mark), params }
}
