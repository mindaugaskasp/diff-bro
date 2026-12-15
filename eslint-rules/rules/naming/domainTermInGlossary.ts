import { readFileSync } from 'node:fs'
import type { ClassNode } from '../../support/ClassNode.ts'
import { createRule } from '../../support/createRule.ts'
import { nameSegments } from '../../support/nameSegments.ts'
import { placeOf } from '../../support/placeOf.ts'
import { roleSuffixOf } from '../../support/roleSuffixOf.ts'

export interface GlossaryOptions {
  readonly glossary: string
}

const TERM = /^\s*- \*\*([^*]+)\*\*/gm

const wordsOf = (term: string): string =>
  nameSegments(term.replaceAll(/[^A-Za-z0-9]+/g, ' ')).join(' ')

function termsIn(path: string): ReadonlySet<string> {
  const text = readFileSync(path, 'utf8')
  return new Set([...text.matchAll(TERM)].map(([, term = '']) => wordsOf(term)))
}

export const domainTermInGlossary = createRule<[GlossaryOptions], 'unknownTerm'>({
  meta: {
    type: 'suggestion',
    messages: {
      unknownTerm:
        "'{{name}}' is a Domain class with no role suffix, so it names a domain concept: add '{{term}}' to the glossary, or give the class its role."
    },
    schema: [
      {
        type: 'object',
        properties: { glossary: { type: 'string' } },
        required: ['glossary'],
        additionalProperties: false
      }
    ],
    defaultOptions: [{ glossary: 'docs/glossary.md' }]
  },
  create(context, [{ glossary }]) {
    if (placeOf(context.filename)?.layer !== 'Domain') return {}
    const terms = termsIn(glossary)
    const check = (node: ClassNode): void => {
      if (!node.id || roleSuffixOf(node.id.name)) return
      const term = wordsOf(node.id.name)
      if (terms.has(term)) return
      context.report({
        node: node.id,
        messageId: 'unknownTerm',
        data: { name: node.id.name, term }
      })
    }
    return { ClassDeclaration: check, ClassExpression: check }
  }
})
