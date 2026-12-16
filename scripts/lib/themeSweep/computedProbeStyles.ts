import type { ProbeStyles } from './ProbeStyles.ts'

// Runs in the renderer, so it is self-contained; passed as a function, never eval'd (rule 8).
export function computedProbeStyles(
  selectors: Readonly<Record<string, string>>
): Record<string, ProbeStyles | null> {
  const found = Object.entries(selectors).map(([key, selector]): [string, ProbeStyles | null] => {
    const element = document.querySelector(selector)
    if (!element) return [key, null]
    const own = getComputedStyle(element)
    const grounds: string[] = []
    for (
      let node: Element | null = element.parentElement ?? element;
      node;
      node = node.parentElement
    )
      grounds.push(getComputedStyle(node).backgroundColor)
    const styles: ProbeStyles = {
      color: own.color,
      background: own.backgroundColor,
      borderWidth: own.borderTopWidth,
      borderColor: own.borderTopColor,
      boxShadow: own.boxShadow,
      outlineStyle: own.outlineStyle,
      outlineColor: own.outlineColor,
      grounds
    }
    return [key, styles]
  })
  return Object.fromEntries(found)
}
