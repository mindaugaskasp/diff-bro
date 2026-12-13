// A record prop declares the fields it relies on, so a bad prop names the
// missing field instead of failing deep in a template.
export function shapeCheck(...keys: readonly string[]): (candidate: unknown) => boolean {
  return (candidate) =>
    typeof candidate === 'object' && candidate !== null && keys.every((key) => key in candidate)
}
