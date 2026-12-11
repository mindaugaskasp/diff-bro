import type { Term } from './Term'

interface Stream {
  readonly isTTY?: boolean
  readonly columns?: number
}

const DEFAULT_WIDTH = 80

// NO_COLOR is a convention to follow, not a preference to weigh, and a
// redirect is not a terminal.
export function termOf(
  environment: Readonly<Record<string, string | undefined>>,
  stream: Stream
): Term {
  const isSilenced = Boolean(environment['NO_COLOR'])
  const columns = stream.columns ?? 0
  return {
    isColoured: stream.isTTY === true && !isSilenced,
    width: columns > 0 ? columns : DEFAULT_WIDTH
  }
}
