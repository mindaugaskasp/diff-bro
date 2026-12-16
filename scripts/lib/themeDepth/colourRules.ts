import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { GLOBAL_STYLES_DIR, discoveredStyleDirs } from '../featureDirs.ts'
import { groupOf } from './groupOf.ts'
import { ROOT } from './palette.ts'

export interface ColourRule {
  readonly where: string
  readonly color: string
  readonly ground: string
  readonly fontSize: string | undefined
  readonly weight: string | undefined
}

const GROUND_PROPERTIES = ['background-color', 'background']
// Comment prose holds colons, which would parse as a declaration swallowing the real one.
const COMMENT = /\/\*[\s\S]*?\*\//g
const RULE = /([^{}]+)\{([^{}]*)\}/g
const DECLARATION = /([a-z-]+)\s*:\s*([^;]+);/gi

const declarationsIn = (body: string): ReadonlyMap<string, string> =>
  new Map(
    [...body.matchAll(DECLARATION)].map((match) => [
      groupOf(match, 1).toLowerCase(),
      groupOf(match, 2).trim()
    ])
  )

const lastLineOf = (selector: string): string =>
  selector
    .trim()
    .slice(selector.trim().lastIndexOf('\n') + 1)
    .trim()

function colourRuleOf(name: string, match: RegExpMatchArray): ColourRule | undefined {
  const declarations = declarationsIn(groupOf(match, 2))
  const color = declarations.get('color')
  const ground = GROUND_PROPERTIES.map((property) => declarations.get(property)).find(Boolean)
  if (!color || !ground) return undefined
  return {
    where: `${name} ${lastLineOf(groupOf(match, 1))}`,
    color,
    ground,
    fontSize: declarations.get('font-size'),
    weight: declarations.get('font-weight')
  }
}

// Only a rule setting both colour and ground can be judged from CSS alone.
const colourRulesIn = (name: string, css: string): ColourRule[] =>
  [...css.replace(COMMENT, '').matchAll(RULE)]
    .map((match) => colourRuleOf(name, match))
    .filter((rule) => rule !== undefined)

const isAudited = (name: string): boolean =>
  name.endsWith('.css') && name !== 'tokens.css' && name !== 'themes.css'

export const componentColourRules = (): ColourRule[] =>
  [GLOBAL_STYLES_DIR, ...discoveredStyleDirs()].flatMap((dir) =>
    readdirSync(join(ROOT, dir))
      .filter(isAudited)
      .flatMap((name) => colourRulesIn(name, readFileSync(join(ROOT, dir, name), 'utf8')))
  )
