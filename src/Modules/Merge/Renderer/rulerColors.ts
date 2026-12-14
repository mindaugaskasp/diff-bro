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
  const colorOf = (token: string): string => {
    probe.style.color = `var(${token})`
    return getComputedStyle(probe).color
  }
  const colors = {
    open: colorOf('--dg-chg'),
    done: colorOf('--dg-add'),
    ours: colorOf('--dg-del'),
    theirs: colorOf('--dg-add')
  }
  probe.remove()
  return colors
}
