import { AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils'

export type CallableNode =
  | TSESTree.FunctionDeclaration
  | TSESTree.FunctionExpression
  | TSESTree.ArrowFunctionExpression
  | TSESTree.TSEmptyBodyFunctionExpression
  | TSESTree.TSDeclareFunction
  | TSESTree.TSMethodSignature

export interface Callable {
  readonly node: CallableNode
  readonly name: string
  readonly nameNode: TSESTree.Identifier
  readonly isMethod: boolean
}

const METHOD_OWNERS: readonly AST_NODE_TYPES[] = [
  AST_NODE_TYPES.MethodDefinition,
  AST_NODE_TYPES.TSAbstractMethodDefinition,
  AST_NODE_TYPES.PropertyDefinition
]

function methodKeyOf(owner: TSESTree.Node): TSESTree.Node | undefined {
  const isMethodOwner =
    owner.type === AST_NODE_TYPES.MethodDefinition ||
    owner.type === AST_NODE_TYPES.TSAbstractMethodDefinition
  if (!isMethodOwner) return undefined
  return owner.kind === 'method' ? owner.key : undefined
}

function memberKeyOf(owner: TSESTree.Node): TSESTree.Node | undefined {
  if (owner.type === AST_NODE_TYPES.Property || owner.type === AST_NODE_TYPES.PropertyDefinition) {
    return owner.computed ? undefined : owner.key
  }
  return methodKeyOf(owner)
}

function ownerNameOf(owner: TSESTree.Node): TSESTree.Node | undefined {
  if (owner.type === AST_NODE_TYPES.VariableDeclarator) return owner.id
  return memberKeyOf(owner)
}

function nameHolderOf(node: CallableNode): TSESTree.Node | null | undefined {
  if (node.type === AST_NODE_TYPES.TSMethodSignature) return node.key
  if (
    node.type === AST_NODE_TYPES.FunctionDeclaration ||
    node.type === AST_NODE_TYPES.TSDeclareFunction
  ) {
    return node.id
  }
  return ownerNameOf(node.parent)
}

function isMethodNode(node: CallableNode): boolean {
  if (node.type === AST_NODE_TYPES.TSMethodSignature) return true
  const owner = node.parent
  if (owner.type === AST_NODE_TYPES.Property) return owner.method
  return METHOD_OWNERS.includes(owner.type)
}

export function callableOf(node: CallableNode): Callable | undefined {
  const holder = nameHolderOf(node)
  if (holder?.type !== AST_NODE_TYPES.Identifier) return undefined
  return { node, name: holder.name, nameNode: holder, isMethod: isMethodNode(node) }
}
