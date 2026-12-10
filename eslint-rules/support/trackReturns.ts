import { AST_NODE_TYPES, type TSESLint, type TSESTree } from '@typescript-eslint/utils'
import { type Callable, type CallableNode, callableOf } from './Callable.ts'

export interface ReturnFrame {
  readonly callable: Callable | undefined
  readonly returned: TSESTree.Expression[]
}

function openFrame(node: CallableNode): ReturnFrame {
  const returned: TSESTree.Expression[] = []
  if (
    node.type === AST_NODE_TYPES.ArrowFunctionExpression &&
    node.body.type !== AST_NODE_TYPES.BlockStatement
  ) {
    returned.push(node.body)
  }
  return { callable: callableOf(node), returned }
}

export function trackReturns(onClose: (frame: ReturnFrame) => void): TSESLint.RuleListener {
  const frames: ReturnFrame[] = []
  const enter = (node: CallableNode): void => {
    frames.push(openFrame(node))
  }
  const exit = (): void => {
    const frame = frames.pop()
    if (frame) onClose(frame)
  }
  const collect = (node: TSESTree.ReturnStatement): void => {
    if (node.argument) frames.at(-1)?.returned.push(node.argument)
  }
  return {
    FunctionDeclaration: enter,
    FunctionExpression: enter,
    ArrowFunctionExpression: enter,
    TSEmptyBodyFunctionExpression: enter,
    TSDeclareFunction: enter,
    TSMethodSignature: enter,
    'FunctionDeclaration:exit': exit,
    'FunctionExpression:exit': exit,
    'ArrowFunctionExpression:exit': exit,
    'TSEmptyBodyFunctionExpression:exit': exit,
    'TSDeclareFunction:exit': exit,
    'TSMethodSignature:exit': exit,
    ReturnStatement: collect
  }
}
