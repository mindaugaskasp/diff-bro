import type { TSESLint, TSESTree } from '@typescript-eslint/utils'
import type ts from 'typescript'

export interface TypeServices {
  readonly checker: ts.TypeChecker
  readonly tsNodeOf: (node: TSESTree.Node) => ts.Node
}

type AnyContext = Readonly<TSESLint.RuleContext<string, readonly unknown[]>>

export function typeServicesOf(context: AnyContext): TypeServices | undefined {
  const services = context.sourceCode.parserServices
  const program = services?.program
  const nodeMap = services?.esTreeNodeToTSNodeMap
  if (!program || !nodeMap) return undefined
  return {
    checker: program.getTypeChecker(),
    tsNodeOf: (node: TSESTree.Node): ts.Node => nodeMap.get(node)
  }
}
