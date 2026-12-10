import { AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils'
import { annotatedShapeOf } from './annotatedShapeOf.ts'
import type { CallableNode } from './Callable.ts'
import { isBooleanExpression } from './isBooleanExpression.ts'
import { type ReturnShape, UNKNOWN_SHAPE } from './ReturnShape.ts'
import { typedShapeOf } from './typedShapeOf.ts'
import type { TypeServices } from './typeServicesOf.ts'

export interface ReturnEvidence {
  readonly returned: readonly TSESTree.Expression[]
  readonly services: TypeServices | undefined
}

function isAsync(node: CallableNode): boolean {
  return node.type !== AST_NODE_TYPES.TSMethodSignature && node.async
}

function hasNoBody(node: CallableNode): boolean {
  return (
    node.type === AST_NODE_TYPES.TSMethodSignature || node.body === null || node.body === undefined
  )
}

function inferredShapeOf(
  node: CallableNode,
  returned: readonly TSESTree.Expression[]
): ReturnShape {
  if (hasNoBody(node)) return UNKNOWN_SHAPE
  return {
    isBoolean: returned.length > 0 && returned.every(isBooleanExpression),
    isNothing: returned.length === 0,
    isPromise: isAsync(node),
    isResult: false
  }
}

export function returnShapeOf(node: CallableNode, evidence: ReturnEvidence): ReturnShape {
  const annotated = node.returnType ? annotatedShapeOf(node.returnType.typeAnnotation) : undefined
  if (annotated) return annotated
  const typed = evidence.services ? typedShapeOf(node, evidence.services) : undefined
  if (typed) return typed
  return node.returnType ? UNKNOWN_SHAPE : inferredShapeOf(node, evidence.returned)
}
