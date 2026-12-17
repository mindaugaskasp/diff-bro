import type { TagRoom } from '../../Domain/Tag/fittingTagCount'

const widthOf = (element: Element | null): number => element?.getBoundingClientRect().width ?? 0

export function tagRoomOf(meta: HTMLElement): TagRoom {
  const tags = [...meta.querySelectorAll('.tag-word')]
  const left = meta.getBoundingClientRect().left
  const lefts = tags.map((tag) => tag.getBoundingClientRect().left - left)
  return {
    available: meta.clientWidth,
    start: lefts[0] ?? 0,
    gap: Number.parseFloat(getComputedStyle(meta).columnGap) || 0,
    more: widthOf(meta.querySelector('.tw-size')),
    widths: tags.map(widthOf)
  }
}
