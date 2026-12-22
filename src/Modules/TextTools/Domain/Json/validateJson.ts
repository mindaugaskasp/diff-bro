import { faultMessage } from '../../../../Shared/Kernel/faultMessage'
import { positionAt } from '../TextFormat/positionAt'
import type { Validity } from '../TextFormat/Validity'
import type { Position } from '../TextFormat/Position'

// V8 names the offset; the line and column are worked out from it.
function positionIn(message: string, content: string): Partial<Position> {
  const offset = /position (\d+)/.exec(message)?.[1]
  return offset === undefined ? {} : positionAt(content, Number(offset))
}

export function validateJson(content: string): Validity {
  try {
    JSON.parse(content)
    return { isValid: true }
  } catch (fault) {
    const error = faultMessage(fault)
    return { isValid: false, error, ...positionIn(error, content) }
  }
}
