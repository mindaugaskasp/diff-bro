export function stemOf(filename: string): string {
  const file = filename.split(/[\\/]/).at(-1) ?? ''
  return file.split('.').at(0) ?? ''
}
