import { ROLE_SUFFIXES } from '../vocabulary.ts'

export type RoleSuffix = keyof typeof ROLE_SUFFIXES

function isRoleSuffix(candidate: string): candidate is RoleSuffix {
  return candidate in ROLE_SUFFIXES
}

export function roleSuffixOf(className: string): RoleSuffix | undefined {
  return Object.keys(ROLE_SUFFIXES)
    .filter(isRoleSuffix)
    .find((suffix) => className.endsWith(suffix) && className !== suffix)
}
