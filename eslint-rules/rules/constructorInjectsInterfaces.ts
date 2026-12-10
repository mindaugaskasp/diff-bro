import { AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils'
import { createRule } from '../support/createRule.ts'
import { importSourceOf } from '../support/importSourceOf.ts'
import { placeOf } from '../support/placeOf.ts'

const CONCRETE_LAYER = /(^|\/)Infrastructure\//

function annotationOf(parameter: TSESTree.Parameter): TSESTree.TypeNode | undefined {
  const target =
    parameter.type === AST_NODE_TYPES.TSParameterProperty ? parameter.parameter : parameter
  return 'typeAnnotation' in target ? target.typeAnnotation?.typeAnnotation : undefined
}

function typeNameOf(parameter: TSESTree.Parameter): TSESTree.Identifier | undefined {
  const annotation = annotationOf(parameter)
  if (annotation?.type !== AST_NODE_TYPES.TSTypeReference) return undefined
  return annotation.typeName.type === AST_NODE_TYPES.Identifier ? annotation.typeName : undefined
}

export const constructorInjectsInterfaces = createRule({
  meta: {
    type: 'problem',
    messages: {
      concrete:
        "'{{name}}' comes from Infrastructure. An Application constructor takes an interface or a Domain type, and App wires the implementation in."
    },
    schema: []
  },
  create(context) {
    if (placeOf(context.filename)?.layer !== 'Application') return {}
    const check = (node: TSESTree.MethodDefinition): void => {
      for (const parameter of node.value.params) {
        const named = typeNameOf(parameter)
        const source = named
          ? importSourceOf(named.name, context.sourceCode.getScope(node))
          : undefined
        if (named && source !== undefined && CONCRETE_LAYER.test(source)) {
          context.report({ node: named, messageId: 'concrete', data: { name: named.name } })
        }
      }
    }
    return { 'MethodDefinition[kind="constructor"]': check }
  }
})
