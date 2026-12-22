// Literal values are how two panels end up with two slightly different buttons.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { motionLiterals } from './motionLiterals.ts'
import { type StateLiteral, stateLiterals } from './stateLiterals.ts'

interface StyleRule {
  readonly name: string
  readonly pattern?: RegExp
  readonly hint: string
}

export interface StyleViolation {
  readonly file: string
  readonly line: number
  readonly text: string
  readonly rule: StyleRule
}

const RULES: readonly StyleRule[] = [
  {
    name: 'color',
    pattern: /(?:^|[\s:(,])(#[0-9a-fA-F]{3,8}\b|(?:rgba?|hsla?)\([^)]*\))/,
    hint: 'use a color token from tokens.css (var(--…))'
  },
  {
    name: 'font-size',
    pattern: /font-size:\s*[\d.]+(px|rem|em)\b/,
    hint: 'use var(--font-xs|sm|md|lg)'
  },
  {
    name: 'font-family',
    // An overlay whose two layers resolve different faces drifts glyph by glyph.
    pattern: /font-family:\s*(?![^;]*(?:inherit|var\())[^;]+/,
    hint: 'use var(--font-mono), or inherit'
  },
  {
    name: 'border-radius',
    pattern: /border-radius:\s*[\d.]+px/,
    hint: 'use var(--radius-sm|radius|radius-lg|radius-pill)'
  }
]

const MOTION_RULE: StyleRule = {
  name: 'motion',
  hint: 'use a duration or curve token from tokens.css (var(--motion-…), var(--ease-…))'
}

const STATE_RULES: Readonly<Record<StateLiteral['kind'], StyleRule>> = {
  'z-index': { name: 'z-index', hint: 'use a layer from tokens.css (var(--z-…))' },
  'disabled-opacity': {
    name: 'disabled-opacity',
    hint: 'use var(--opacity-off) or var(--opacity-off-soft)'
  }
}

// Shadows, scrims and gradients are effects, not palette colours.
const ALLOWED_LINE = /box-shadow|text-shadow|backdrop-filter|color-mix|linear-gradient/
const EXEMPT = 'token-exempt'

// Blanked, not removed, so line numbers hold; a token-exempt comment is the mechanism and stays.
const blankComments = (css: string): string =>
  css.replace(/\/\*[\s\S]*?\*\//g, (comment) =>
    comment.includes(EXEMPT) ? comment : comment.replace(/[^\n]/g, ' ')
  )

const sheetLines = (root: string, file: string): string[] =>
  blankComments(readFileSync(join(root, file), 'utf8')).split('\n')

const ruleFor = (line: string): StyleRule | undefined =>
  RULES.find((rule) => rule.pattern?.test(line))

// Prettier wraps an allowed declaration over several lines; all of them are exempt to its `;`.
function allowedLines(lines: readonly string[]): Set<number> {
  const allowed = new Set<number>()
  let isOpen = false
  for (const [index, line] of lines.entries()) {
    if (isOpen || ALLOWED_LINE.test(line)) allowed.add(index)
    isOpen = allowed.has(index) && !line.includes(';')
  }
  return allowed
}

export function tokenViolations(root: string, file: string): StyleViolation[] {
  const lines = sheetLines(root, file)
  const allowed = allowedLines(lines)
  return lines.flatMap((line, i) => {
    const rule = ruleFor(line)
    const isExempt = allowed.has(i) || (lines[i - 1] ?? '').includes(EXEMPT)
    return rule === undefined || isExempt ? [] : [{ file, line: i + 1, text: line.trim(), rule }]
  })
}

export function stateViolations(root: string, file: string): StyleViolation[] {
  return stateLiterals(sheetLines(root, file).join('\n')).map(({ line, text, kind }) => ({
    file,
    line,
    text,
    rule: STATE_RULES[kind]
  }))
}

export function motionViolations(root: string, file: string): StyleViolation[] {
  return motionLiterals(sheetLines(root, file).join('\n')).map(({ line, text }) => ({
    file,
    line,
    text,
    rule: MOTION_RULE
  }))
}
