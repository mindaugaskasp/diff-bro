export function nameSegments(name: string): string[] {
  return name
    .replaceAll(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replaceAll(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/[\s_$.-]+/)
    .filter((segment) => segment.length > 0)
    .map((segment) => segment.toLowerCase())
}
