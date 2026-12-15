// A duration or curve written into a transition or animation instead of read
// from the motion tokens: reduced motion zeroes the tokens, so a literal keeps moving.

const MOTION_DECLARATION = /^\s*(?:transition|animation)(?:-[a-z-]+)?\s*:/
const TIME = /(?<![\w.-])(?:\d+\.?\d*|\.\d+)m?s(?![\w-])/
// `linear` and `steps()` describe the mechanics of a loop, not a style of curve.
const CURVE = /(?<![\w-])(?:ease(?:-in-out|-in|-out)?(?![\w-])|cubic-bezier\()/
const EXEMPT = /token-exempt/

const isZero = (time) => parseFloat(time) === 0

function literalIn(line) {
  const time = TIME.exec(line)
  if (time && !isZero(time[0])) return time[0]
  return CURVE.exec(line)?.[0] ?? null
}

/**
 * Every motion literal in a stylesheet, as `{ line, text, literal }`. A declaration
 * Prettier wraps over several lines is read to its `;`, and a
 * `token-exempt` comment on the line before it exempts all of it.
 * @param {string} css
 */
export function motionLiterals(css) {
  const lines = css.split('\n')
  const found = []
  let declaration = null
  lines.forEach((line, index) => {
    if (!declaration && MOTION_DECLARATION.test(line)) {
      declaration = { isExempt: EXEMPT.test(lines[index - 1] ?? '') }
    }
    if (!declaration) return
    const literal = declaration.isExempt ? null : literalIn(line.replace(/\/\*.*?\*\//g, ''))
    if (literal) found.push({ line: index + 1, text: line.trim(), literal })
    if (/[;}]/.test(line)) declaration = null
  })
  return found
}
