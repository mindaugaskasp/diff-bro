// `@vue/shared@3.4.21`: the last @ is the separator, so a scoped name keeps
// its own. A peer suffix, `vue@3.4.21(typescript@5.4.0)`, names a variant of
// the same package and not another one.
export function splitPackageKey(key: string): { name: string; version: string } | null {
  const bare = key.replace(/^\//u, '').replace(/\(.*\)$/u, '')
  const split = bare.lastIndexOf('@')
  const [name, version] = [bare.slice(0, split), bare.slice(split + 1)]
  return split > 0 && version !== '' ? { name, version } : null
}
