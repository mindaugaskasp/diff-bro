// A literal duration or curve keeps moving when reduced motion zeroes the tokens.
export interface MotionLiteral {
  readonly line: number
  readonly text: string
  readonly literal: string
}

const MOTION_DECLARATION = /^\s*(?:transition|animation)(?:-[a-z-]+)?\s*:/
const TIME = /(?<![\w.-])(?:\d+\.?\d*|\.\d+)m?s(?![\w-])/
// `linear` and `steps()` describe the mechanics of a loop, not a style of curve.
const CURVE = /(?<![\w-])(?:ease(?:-in-out|-in|-out)?(?![\w-])|cubic-bezier\()/
const EXEMPT = 'token-exempt'

const isZero = (time: string): boolean => parseFloat(time) === 0

function literalIn(line: string): string | undefined {
  const time = TIME.exec(line)?.[0]
  if (time !== undefined && !isZero(time)) return time
  return CURVE.exec(line)?.[0]
}

interface OpenDeclaration {
  readonly isExempt: boolean
}

function openedAt(line: string, before: string): OpenDeclaration | undefined {
  return MOTION_DECLARATION.test(line) ? { isExempt: before.includes(EXEMPT) } : undefined
}

function literalFound(line: string, index: number, open: OpenDeclaration): MotionLiteral[] {
  const literal = open.isExempt ? undefined : literalIn(line.replace(/\/\*.*?\*\//g, ''))
  return literal === undefined ? [] : [{ line: index + 1, text: line.trim(), literal }]
}

export function motionLiterals(css: string): MotionLiteral[] {
  const lines = css.split('\n')
  const found: MotionLiteral[] = []
  let open: OpenDeclaration | undefined
  for (const [index, line] of lines.entries()) {
    open ??= openedAt(line, lines[index - 1] ?? '')
    if (open === undefined) continue
    found.push(...literalFound(line, index, open))
    if (/[;}]/.test(line)) open = undefined
  }
  return found
}
