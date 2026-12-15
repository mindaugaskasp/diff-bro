import { HARDENING } from './hardening'

// Where the repository holding the working folder begins.
export function repositoryRootVector(): string[] {
  return [...HARDENING, 'rev-parse', '--show-toplevel']
}
