import { AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils'
import { createRule } from '../../support/createRule.ts'
import { nameSegments } from '../../support/nameSegments.ts'
import {
  BANNED_MEMBER_EXCEPTIONS,
  BANNED_SEGMENTS,
  BANNED_SEGMENT_EXCEPTIONS,
  LEADING_ONLY_SEGMENTS,
  MIN_IDENTIFIER_LENGTH,
  SHORT_NAME_ALLOWLIST
} from '../../vocabulary.ts'

const MEMBER_KEYS =
  ':matches(MethodDefinition, PropertyDefinition, TSPropertySignature, TSMethodSignature, TSAbstractMethodDefinition, TSAbstractPropertyDefinition)[computed=false] > Identifier.key'

const DECLARING_NODES = [
  'VariableDeclaration',
  'FunctionDeclaration',
  'FunctionExpression',
  'ArrowFunctionExpression',
  'TSDeclareFunction',
  'TSEmptyBodyFunctionExpression',
  'ClassDeclaration',
  'TSTypeAliasDeclaration',
  'TSInterfaceDeclaration',
  'CatchClause'
].join(', ')

function bannedWordOf(name: string): string | undefined {
  if (BANNED_SEGMENT_EXCEPTIONS.includes(name)) return undefined
  return nameSegments(name).find(
    (segment, index) =>
      BANNED_SEGMENTS.includes(segment) && (index === 0 || !LEADING_ONLY_SEGMENTS.includes(segment))
  )
}

type OwningType =
  TSESTree.TSTypeAliasDeclaration | TSESTree.TSInterfaceDeclaration | TSESTree.ClassDeclaration

function isOwningType(node: TSESTree.Node): node is OwningType {
  return (
    node.type === AST_NODE_TYPES.TSTypeAliasDeclaration ||
    node.type === AST_NODE_TYPES.TSInterfaceDeclaration ||
    node.type === AST_NODE_TYPES.ClassDeclaration
  )
}

function ownerNameOf(member: TSESTree.Node): string | undefined {
  let current = member.parent
  while (current && !isOwningType(current)) current = current.parent
  return current?.id?.name
}

function isExemptMember(member: TSESTree.Identifier): boolean {
  const owner = ownerNameOf(member)
  return owner !== undefined && (BANNED_MEMBER_EXCEPTIONS[owner] ?? []).includes(member.name)
}

function isTooShort(name: string): boolean {
  return name.length < MIN_IDENTIFIER_LENGTH && !SHORT_NAME_ALLOWLIST.includes(name)
}

function stemOf(filename: string): string {
  const file = filename.split(/[\\/]/).at(-1) ?? ''
  return file.split('.').at(0) ?? ''
}

function bannedFileOf(filename: string): { name: string; word: string } | undefined {
  const name = stemOf(filename)
  const word = bannedWordOf(name)
  return word === undefined ? undefined : { name, word }
}

export const bannedVocabulary = createRule({
  meta: {
    type: 'suggestion',
    messages: {
      banned: "'{{name}}' contains the banned word '{{word}}'. Say what it is.",
      bannedFile: "The file name '{{name}}' contains the banned word '{{word}}'.",
      tooShort: `'{{name}}' is shorter than ${String(MIN_IDENTIFIER_LENGTH)} characters.`
    },
    schema: []
  },
  create(context) {
    const checkWord = (node: TSESTree.Identifier): void => {
      const word = bannedWordOf(node.name)
      if (word === undefined) return
      context.report({ node, messageId: 'banned', data: { name: node.name, word } })
    }
    const checkBinding = (node: TSESTree.Identifier): void => {
      checkWord(node)
      if (!isTooShort(node.name)) return
      context.report({ node, messageId: 'tooShort', data: { name: node.name } })
    }
    const checkDeclared = (node: TSESTree.Node): void => {
      const variables = context.sourceCode.getDeclaredVariables(node)
      new Set(variables.flatMap((variable) => variable.identifiers)).forEach(checkBinding)
    }
    const checkFile = (node: TSESTree.Program): void => {
      const naming = bannedFileOf(context.filename)
      if (!naming) return
      context.report({ node, loc: node.loc.start, messageId: 'bannedFile', data: naming })
    }
    const checkMember = (node: TSESTree.Identifier): void => {
      if (!isExemptMember(node)) checkWord(node)
    }
    return {
      Program: checkFile,
      [`:matches(${DECLARING_NODES})`]: checkDeclared,
      [MEMBER_KEYS]: checkMember
    }
  }
})
