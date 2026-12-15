import { AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils'
import type ts from 'typescript'
import type { CallableNode } from './Callable.ts'
import type { TypeServices } from './typeServicesOf.ts'

const PORTS_DIRECTORY = '/Ports/'

function isPortType(type: ts.Type): boolean {
  const symbol = type.aliasSymbol ?? type.getSymbol()
  const declarations = symbol?.declarations ?? []
  return declarations.some((declaration) =>
    declaration.getSourceFile().fileName.includes(PORTS_DIRECTORY)
  )
}

function isConstructor(member: TSESTree.ClassElement): member is TSESTree.MethodDefinition {
  return member.type === AST_NODE_TYPES.MethodDefinition && member.kind === 'constructor'
}

function constructorParametersOf(node: CallableNode): readonly TSESTree.Parameter[] {
  const classBody = node.parent.parent
  if (classBody?.type !== AST_NODE_TYPES.ClassBody) return []
  return classBody.body.find(isConstructor)?.value.params ?? []
}

export function isGivenPort(node: CallableNode, services: TypeServices): boolean {
  const parameters = [...node.params, ...constructorParametersOf(node)]
  return parameters.some((parameter) =>
    isPortType(services.checker.getTypeAtLocation(services.tsNodeOf(parameter)))
  )
}
