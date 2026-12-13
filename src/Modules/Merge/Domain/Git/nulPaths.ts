// The fields of git's `-z` output: NUL-terminated, so the last is empty.
export function nulPaths(output: string | null | undefined): string[] {
  return (output ?? '').split('\0').filter((path) => path !== '')
}
