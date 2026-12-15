import { HARDENING } from './hardening'

// Where a file sits in its repository, spelled by git. Computing it needs
// both ends in one form, and they are not: Windows hands out an 8.3 path
// where git answers the long one, and macOS reports /private/var for /var.
// The file is one main has held since the launch, and goes after `--`.
export function pathInRepositoryVector(file: string): string[] {
  return [...HARDENING, 'ls-files', '--full-name', '-z', '--error-unmatch', '--', file]
}
