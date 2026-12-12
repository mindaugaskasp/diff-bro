export interface RulerColors {
  readonly open: string
  readonly done: string
  readonly ours: string
  readonly theirs: string
}

// The scrollbar marks are painted on a canvas, so they take a colour and not
// a token. Resolved through a probe and not read off the root: several of
// the tokens are colour mixes, which come back unevaluated from there.
export function rulerColors(): RulerColors {
  const probe = document.createElement('span')
  probe.style.display = 'none'
  document.body.append(probe)
  const colorOf = (token: string, fallback: string): string => {
    probe.style.color = `var(${token})`
    return getComputedStyle(probe).color || fallback
  }
  const colors = {
    open: colorOf('--dg-chg', '#c08a2e'),
    done: colorOf('--dg-add', '#2e8b57'),
    ours: colorOf('--dg-del', '#b3402f'),
    theirs: colorOf('--dg-add', '#2e8b57')
  }
  probe.remove()
  return colors
}
