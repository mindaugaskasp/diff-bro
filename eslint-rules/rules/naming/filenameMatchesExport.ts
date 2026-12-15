import type { TSESTree } from '@typescript-eslint/utils'
import { createRule } from '../../support/createRule.ts'
import { type NamedExport, exportsOf } from '../../support/exportsOf.ts'
import { stemOf } from '../../support/stemOf.ts'

const SURFACES: readonly string[] = ['index', 'renderer', 'main', 'quicklook']

const foldedName = (name: string): string => name.replaceAll('_', '').toLowerCase()

// The export a file is named after: its one runtime export, or failing that its one type.
function subjectOf(exported: readonly NamedExport[]): NamedExport | undefined {
  const runtime = exported.filter((candidate) => candidate.kind !== 'type')
  const candidates = runtime.length > 0 ? runtime : exported
  return candidates.length === 1 ? candidates.at(0) : undefined
}

function isCasedFor(stem: string, kind: NamedExport['kind']): boolean {
  const isCapital = /^[A-Z]/.test(stem)
  if (kind === 'function') return !isCapital
  return kind === 'constant' || isCapital
}

export const filenameMatchesExport = createRule({
  meta: {
    type: 'suggestion',
    messages: {
      mismatch:
        "This file is '{{stem}}' but exports '{{name}}'. Name the file after what it exports.",
      casing:
        "'{{stem}}' exports a {{kind}}: PascalCase for a class or type, camelCase for a function."
    },
    schema: []
  },
  create(context) {
    const stem = stemOf(context.filename)
    if (SURFACES.includes(stem)) return {}
    const check = (program: TSESTree.Program): void => {
      const subject = subjectOf(exportsOf(program))
      if (!subject) return
      const details = { stem, name: subject.name, kind: subject.kind }
      if (foldedName(stem) !== foldedName(subject.name)) {
        context.report({ node: subject.node, messageId: 'mismatch', data: details })
        return
      }
      if (!isCasedFor(stem, subject.kind))
        context.report({ node: subject.node, messageId: 'casing', data: details })
    }
    return { Program: check }
  }
})
