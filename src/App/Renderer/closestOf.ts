// The nearest element up from a target that matches; null where the
// target is not an element.
export function closestOf(target: unknown, selector: string): unknown {
  const closest: unknown = Reflect.get(Object(target), 'closest')
  return typeof closest === 'function' ? Reflect.apply(closest, target, [selector]) : null
}
