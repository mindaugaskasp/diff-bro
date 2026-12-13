import { HARDENING } from './hardening'

// Every file still in conflict, in git's own order. NUL-terminated: without
// `-z` git quotes a name holding a non-ASCII byte, and the quoted form then
// travels as if it were the name.
export function unmergedVector(): string[] {
  return [...HARDENING, 'diff', '--name-only', '--diff-filter=U', '--no-color', '-z']
}
