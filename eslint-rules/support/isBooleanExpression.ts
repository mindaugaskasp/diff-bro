import { AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils'
import { QUESTION_PREFIXES } from '../vocabulary.ts'
import { hasLeadingSegment } from './leadingSegment.ts'

const COMPARISONS: readonly string[] = [
  '===',
  '!==',
  '==',
  '!=',
  '<',
  '>',
  '<=',
  '>=',
  'in',
  'instanceof'
]
const BOOLEAN_CALLS: readonly string[] = [
  'Boolean',
  'includes',
  'has',
  'some',
  'every',
  'test',
  'startsWith',
  'endsWith',
  'isArray'
]

function calleeNameOf(callee: TSESTree.Expression): string | undefined {
  if (callee.type === AST_NODE_TYPES.Identifier) return callee.name
  if (callee.type !== AST_NODE_TYPES.MemberExpression) return undefined
  return callee.property.type === AST_NODE_TYPES.Identifier ? callee.property.name : undefined
}

function isBooleanCall(call: TSESTree.CallExpression): boolean {
  const name = calleeNameOf(call.callee)
  if (name === undefined) return false
  return BOOLEAN_CALLS.includes(name) || hasLeadingSegment(name, QUESTION_PREFIXES)
}

function isBooleanOperation(expression: TSESTree.Expression): boolean {
  if (expression.type === AST_NODE_TYPES.UnaryExpression) return expression.operator === '!'
  if (expression.type === AST_NODE_TYPES.BinaryExpression) {
    return COMPARISONS.includes(expression.operator)
  }
  if (expression.type !== AST_NODE_TYPES.LogicalExpression) return false
  if (expression.operator === '??') return false
  return isBooleanExpression(expression.left) && isBooleanExpression(expression.right)
}

export function isBooleanExpression(expression: TSESTree.Expression): boolean {
  if (expression.type === AST_NODE_TYPES.Literal) return typeof expression.value === 'boolean'
  if (expression.type === AST_NODE_TYPES.CallExpression) return isBooleanCall(expression)
  return isBooleanOperation(expression)
}
