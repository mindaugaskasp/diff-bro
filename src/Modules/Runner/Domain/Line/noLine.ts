import type { LineScan } from './LineScan'

// Line numbers are 1-based, so the first place holds a line with nothing on it.
export const NO_LINE: LineScan = {
  text: '',
  indent: 0,
  isStartingInside: false,
  hasCode: false,
  lastChar: '',
  depth: 0,
  isOpenAtEnd: false
}
