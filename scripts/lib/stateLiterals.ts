// A literal layer or disabled opacity is how two dialogs fight over the top and two off states differ.
export interface StateLiteral {
  readonly line: number
  readonly text: string
  readonly kind: 'z-index' | 'disabled-opacity'
}

const LAYER = /^\s*z-index\s*:\s*-?\d/
const DIMMED = /^\s*opacity\s*:\s*0?\.\d/
const OFF_STATE = /:disabled|\[disabled|aria-disabled|\.disabled\b|\.off\b/
const EXEMPT = 'token-exempt'

function kindOf(line: string, selector: string): StateLiteral['kind'] | undefined {
  if (LAYER.test(line)) return 'z-index'
  return DIMMED.test(line) && OFF_STATE.test(selector) ? 'disabled-opacity' : undefined
}

// A selector list runs over several lines to its `{`; a `}` ends the rule.
function selectorAfter(line: string, selector: string): string {
  if (line.includes('}')) return ''
  return line.includes('{') || !selector.includes('{') ? selector + line : selector
}

export function stateLiterals(css: string): StateLiteral[] {
  const lines = css.split('\n')
  const found: StateLiteral[] = []
  let selector = ''
  for (const [index, line] of lines.entries()) {
    const kind = line.includes('{') ? undefined : kindOf(line, selector)
    const isExempt = (lines[index - 1] ?? '').includes(EXEMPT)
    if (kind !== undefined && !isExempt) found.push({ line: index + 1, text: line.trim(), kind })
    selector = selectorAfter(line, selector)
  }
  return found
}
