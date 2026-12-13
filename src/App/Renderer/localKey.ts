// Where a stored name lives in a window with no file store.
export function localKey(name: string): string {
  return `diffbro.${name}`
}
