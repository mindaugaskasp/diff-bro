import { storedSide } from './storedSide'
import type { TabSnapshot } from '../Tab/TabSnapshot'

const textOf = (held: unknown): string => (typeof held === 'string' ? held : '')

const fieldOf = (held: object, name: string): unknown => Reflect.get(held, name)

// A view that was never recorded stays unknown and is not read as off.
const viewOf = (held: unknown): boolean | undefined =>
  typeof held === 'boolean' ? held : undefined

// A stored comparison, put back into the shape one is restored from,
// whatever a hand did to the file. Null for what is no object.
export function snapshotOf(raw: unknown): TabSnapshot | null {
  if (typeof raw !== 'object' || raw === null) return null
  return {
    mode: fieldOf(raw, 'mode') === 'paste' ? 'paste' : 'files',
    left: storedSide(fieldOf(raw, 'left')),
    right: storedSide(fieldOf(raw, 'right')),
    pasteLeft: textOf(fieldOf(raw, 'pasteLeft')),
    pasteRight: textOf(fieldOf(raw, 'pasteRight')),
    pasteLeftFile: storedSide(fieldOf(raw, 'pasteLeftFile')),
    pasteRightFile: storedSide(fieldOf(raw, 'pasteRightFile')),
    pasteLeftName: textOf(fieldOf(raw, 'pasteLeftName')),
    pasteRightName: textOf(fieldOf(raw, 'pasteRightName')),
    renderSideBySide: fieldOf(raw, 'renderSideBySide') !== false,
    ignoreTrimWhitespace: fieldOf(raw, 'ignoreTrimWhitespace') === true,
    semanticView: viewOf(fieldOf(raw, 'semanticView'))
  }
}
