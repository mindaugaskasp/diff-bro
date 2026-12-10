import { AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils'
import { type CallableNode, callableOf } from '../../support/Callable.ts'
import { createRule } from '../../support/createRule.ts'
import { hasLeadingSegment, isLedBy } from '../../support/leadingSegment.ts'
import { QUESTION_PREFIXES, READER_PREFIXES } from '../../vocabulary.ts'

interface ReaderFrame {
  readonly node: CallableNode
  readonly readerName: string | undefined
  readonly parameterNames: readonly string[]
}

function accessorNameOf(node: CallableNode): string | undefined {
  const owner = node.parent
  if (owner.type !== AST_NODE_TYPES.MethodDefinition || owner.kind !== 'get') return undefined
  return owner.key.type === AST_NODE_TYPES.Identifier ? owner.key.name : undefined
}

function readerNameOf(node: CallableNode): string | undefined {
  const callable = callableOf(node)
  if (!callable?.isMethod) return accessorNameOf(node)
  const isReader =
    isLedBy(callable.name, READER_PREFIXES) || hasLeadingSegment(callable.name, QUESTION_PREFIXES)
  return isReader ? callable.name : undefined
}

function rootOf(target: TSESTree.Node): TSESTree.Node {
  let current = target
  while (current.type === AST_NODE_TYPES.MemberExpression) current = current.object
  return current
}

function ownerOf(frames: readonly ReaderFrame[], root: TSESTree.Node): ReaderFrame | undefined {
  if (root.type === AST_NODE_TYPES.Identifier) {
    return frames.findLast((frame) => frame.parameterNames.includes(root.name))
  }
  if (root.type !== AST_NODE_TYPES.ThisExpression) return undefined
  const isBound = (frame: ReaderFrame): boolean =>
    frame.node.type !== AST_NODE_TYPES.ArrowFunctionExpression
  return frames.findLast(isBound) ?? frames.at(0)
}

export const readerDoesNotMutate = createRule({
  meta: {
    type: 'problem',
    messages: {
      mutates: "'{{name}}' is named as a reader, so it must not assign to this or to a parameter."
    },
    schema: []
  },
  create(context) {
    const frames: ReaderFrame[] = []
    const enter = (node: CallableNode): void => {
      const parameterNames = context.sourceCode
        .getDeclaredVariables(node)
        .map((variable) => variable.name)
      frames.push({ node, readerName: readerNameOf(node), parameterNames })
    }
    const exit = (): void => {
      frames.pop()
    }
    const check = (target: TSESTree.Node): void => {
      const name = ownerOf(frames, rootOf(target))?.readerName
      if (name !== undefined) context.report({ node: target, messageId: 'mutates', data: { name } })
    }
    return {
      FunctionDeclaration: enter,
      FunctionExpression: enter,
      ArrowFunctionExpression: enter,
      'FunctionDeclaration:exit': exit,
      'FunctionExpression:exit': exit,
      'ArrowFunctionExpression:exit': exit,
      'AssignmentExpression > .left': check,
      'UpdateExpression > .argument': check
    }
  }
})
