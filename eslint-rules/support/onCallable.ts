import type { TSESLint } from '@typescript-eslint/utils'
import { type Callable, type CallableNode, callableOf } from './Callable.ts'

export function onCallable(visit: (callable: Callable) => void): TSESLint.RuleListener {
  const enter = (node: CallableNode): void => {
    const callable = callableOf(node)
    if (callable) visit(callable)
  }
  return {
    FunctionDeclaration: enter,
    FunctionExpression: enter,
    ArrowFunctionExpression: enter,
    TSEmptyBodyFunctionExpression: enter,
    TSDeclareFunction: enter,
    TSMethodSignature: enter
  }
}
