interface Choosable {
  readonly isEnabled?: boolean | undefined
  readonly isSeparator?: boolean | undefined
}

// The next entry the arrow keys may land on, going round at both ends and
// past rules and what is turned off; -1 where nothing can be chosen.
export function nextEnabledIndex(
  ...[entries, from, delta]: [readonly Choosable[] | null | undefined, number, number]
): number {
  const menu = entries ?? []
  for (let step = 1; step <= menu.length; step += 1) {
    const place = (((from + delta * step) % menu.length) + menu.length) % menu.length
    if (menu[place]?.isEnabled === true && menu[place].isSeparator !== true) return place
  }
  return -1
}
