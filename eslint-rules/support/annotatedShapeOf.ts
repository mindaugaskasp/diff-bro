import { AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils'
import { type ReturnShape, UNKNOWN_SHAPE } from './ReturnShape.ts'

const NOTHING_TYPES: readonly AST_NODE_TYPES[] = [
  AST_NODE_TYPES.TSVoidKeyword,
  AST_NODE_TYPES.TSUndefinedKeyword
]

const BOOLEAN_TYPES: readonly AST_NODE_TYPES[] = [
  AST_NODE_TYPES.TSBooleanKeyword,
  AST_NODE_TYPES.TSTypePredicate
]

function promiseShapeOf(reference: TSESTree.TSTypeReference): ReturnShape {
  const awaited = reference.typeArguments?.params.at(0)
  const inner = awaited ? annotatedShapeOf(awaited) : undefined
  return { ...(inner ?? UNKNOWN_SHAPE), isPromise: true }
}

function referenceShapeOf(reference: TSESTree.TSTypeReference): ReturnShape | undefined {
  if (reference.typeName.type !== AST_NODE_TYPES.Identifier) return undefined
  if (reference.typeName.name === 'Result') return { ...UNKNOWN_SHAPE, isResult: true }
  return reference.typeName.name === 'Promise' ? promiseShapeOf(reference) : undefined
}

export function annotatedShapeOf(typeNode: TSESTree.TypeNode): ReturnShape | undefined {
  if (BOOLEAN_TYPES.includes(typeNode.type)) return { ...UNKNOWN_SHAPE, isBoolean: true }
  if (NOTHING_TYPES.includes(typeNode.type)) return { ...UNKNOWN_SHAPE, isNothing: true }
  if (typeNode.type === AST_NODE_TYPES.TSTypeReference) return referenceShapeOf(typeNode)
  return undefined
}
