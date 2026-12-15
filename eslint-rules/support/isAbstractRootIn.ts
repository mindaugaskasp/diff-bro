import { AST_NODE_TYPES, ASTUtils, type TSESLint, type TSESTree } from '@typescript-eslint/utils'
import ts from 'typescript'
import type { TypeServices } from './typeServicesOf.ts'

const ERROR_CLASS = 'Error'

function isRootHeritage(clauses: ts.NodeArray<ts.HeritageClause> | undefined): boolean {
  const parents = (clauses ?? [])
    .filter((clause) => clause.token === ts.SyntaxKind.ExtendsKeyword)
    .flatMap((clause) => [...clause.types])
  return parents.every((parent) => parent.expression.getText() === ERROR_CLASS)
}

function isAbstractRoot(declaration: ts.Declaration): boolean {
  if (!ts.isClassDeclaration(declaration)) return false
  const isAbstract = (ts.getCombinedModifierFlags(declaration) & ts.ModifierFlags.Abstract) !== 0
  return isAbstract && isRootHeritage(declaration.heritageClauses)
}

function resolvedSymbolOf(node: ts.Node, checker: ts.TypeChecker): ts.Symbol | undefined {
  const symbol = checker.getSymbolAtLocation(node)
  if (!symbol) return undefined
  return (symbol.flags & ts.SymbolFlags.Alias) === 0 ? symbol : checker.getAliasedSymbol(symbol)
}

export function isAbstractRootTyped(parent: TSESTree.Node, services: TypeServices): boolean {
  const symbol = resolvedSymbolOf(services.tsNodeOf(parent), services.checker)
  return (symbol?.declarations ?? []).some(isAbstractRoot)
}

function isRootParent(parent: TSESTree.Node | null): boolean {
  if (parent === null) return true
  return parent.type === AST_NODE_TYPES.Identifier && parent.name === ERROR_CLASS
}

export function isAbstractRootInScope(
  parent: TSESTree.Identifier,
  scope: TSESLint.Scope.Scope
): boolean {
  const definition = ASTUtils.findVariable(scope, parent.name)?.defs.at(0)?.node
  if (definition?.type !== AST_NODE_TYPES.ClassDeclaration) return false
  return definition.abstract && isRootParent(definition.superClass)
}
