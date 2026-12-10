import ts from 'typescript'
import type { CallableNode } from './Callable.ts'
import type { ReturnShape } from './ReturnShape.ts'
import type { TypeServices } from './typeServicesOf.ts'

function isNamedResult(type: ts.Type): boolean {
  return type.aliasSymbol?.name === 'Result' || type.getSymbol()?.name === 'Result'
}

function shapeOfType(type: ts.Type, checker: ts.TypeChecker): ReturnShape {
  const awaited = checker.getAwaitedType(type) ?? type
  return {
    isBoolean: (awaited.flags & ts.TypeFlags.BooleanLike) !== 0,
    isNothing: (awaited.flags & ts.TypeFlags.VoidLike) !== 0,
    isPromise: awaited !== type,
    isResult: isNamedResult(awaited)
  }
}

export function typedShapeOf(node: CallableNode, services: TypeServices): ReturnShape | undefined {
  const declaration = services.tsNodeOf(node)
  if (!ts.isFunctionLike(declaration)) return undefined
  const signature = services.checker.getSignatureFromDeclaration(declaration)
  return signature ? shapeOfType(signature.getReturnType(), services.checker) : undefined
}
