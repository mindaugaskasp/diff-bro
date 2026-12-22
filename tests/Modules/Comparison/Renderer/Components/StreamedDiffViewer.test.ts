import { describe, expect, it } from 'vitest'
import { type VNode, h } from 'vue'
import StreamedDiffViewer from '../../../../../src/Modules/Comparison/Renderer/Components/StreamedDiffViewer.vue'
import StreamedMarker from '../../../../../src/Modules/Comparison/Renderer/Components/StreamedMarker.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import { type Desk, type DeskScript, openDesk } from './viewerDesk'

type Opened = Exclude<NonNullable<DeskScript['opened']>, string>

const OPENED: Opened = {
  token: 'one',
  runs: Int32Array.from([1, 0, 1, 0, 1, 0, 1, 1, 1, 1]),
  additions: 1,
  deletions: 1,
  isApproximate: false,
  leftLines: 2,
  rightLines: 2,
  isTruncated: false,
  maxLines: 2_000_000
}

const bigFile = (path: string): { path: string; name: string; kind: string; size: number } => ({
  path,
  name: path.slice(path.lastIndexOf('/') + 1),
  kind: 'streamed',
  size: 900_000_000
})

function streamedDesk(opened: DeskScript['opened']): Desk {
  const opening = openDesk(opened === undefined ? {} : { opened })
  opening.store.receive('left', bigFile('/big/a.log'))
  opening.store.receive('right', bigFile('/big/b.log'))
  return opening
}

const textOf = (element: Element): string => element.textContent.replaceAll(/\s+/g, ' ').trim()

describe('StreamedMarker', () => {
  it('says the comparison is streamed, and while it indexes', () => {
    const marker = mountComponent(StreamedMarker, { isLoading: true })
    expect(textOf(marker.find('.mark-why'))).toBe('Indexing both files by line…')
    expect(marker.root.querySelector('.mark-capped')).toBeNull()
  })

  it('says only the first lines were compared when capped', () => {
    const summary = { ...OPENED, isTruncated: true, maxLines: 1000 }
    const marker = mountComponent(StreamedMarker, { summary })
    expect(textOf(marker.find('.mark-why'))).toBe(
      'Read from disk as you scroll — too large to load in full.'
    )
    expect(textOf(marker.find('.mark-capped'))).toBe(
      `Only the first ${(1000).toLocaleString()} lines of each file are compared.`
    )
  })
})

const ORIGIN = { slots: { origin: (): VNode => h('i', { class: 'origin' }, 'from Ana') } }

describe('StreamedDiffViewer', () => {
  it('seats what the shell says of where the diff came from in its band, ahead of the band’s end', async () => {
    const viewer = mountComponent(StreamedDiffViewer, { desk: streamedDesk(OPENED).desk }, ORIGIN)
    await viewer.settle()
    expect(viewer.find('.status-band > .origin').nextElementSibling?.className).toContain(
      'band-end'
    )
  })

  it('draws the rows read from disk, marking what went and what came', async () => {
    const { desk, captured } = streamedDesk(OPENED)
    const viewer = mountComponent(StreamedDiffViewer, { desk })
    await viewer.settle()
    expect(captured).toHaveLength(1)
    const rows = viewer.findAll('.srow')
    expect(rows.length).toBeGreaterThan(0)
    expect(textOf(viewer.find('.status-band'))).toContain('1 added · 1 removed')
    expect(viewer.findAll('.txt.del, .txt.add').length).toBeGreaterThan(0)
  })

  it('says identical files are identical, and a best fit when it is one', async () => {
    const same = { ...OPENED, additions: 0, deletions: 0, isApproximate: true }
    const { desk } = streamedDesk(same)
    const viewer = mountComponent(StreamedDiffViewer, { desk })
    await viewer.settle()
    expect(viewer.root.querySelector('.identical-row')).not.toBeNull()
    expect(viewer.root.querySelector('.capped')).not.toBeNull()
  })

  it('says files that may no longer be read, or could not be', async () => {
    const refused = mountComponent(StreamedDiffViewer, { desk: streamedDesk('not-permitted').desk })
    await refused.settle()
    expect(textOf(refused.find('.stream-empty'))).toBe('These files can no longer be read.')
    refused.unmount()
    const broken = mountComponent(StreamedDiffViewer, { desk: streamedDesk('unreadable').desk })
    await broken.settle()
    expect(textOf(broken.find('.stream-empty'))).toBe(
      'This comparison could not be read from disk.'
    )
  })

  it('says a large file needs another file to compare with', async () => {
    const { desk } = openDesk({ opened: OPENED })
    const viewer = mountComponent(StreamedDiffViewer, { desk })
    await viewer.settle()
    expect(textOf(viewer.find('.stream-empty'))).toBe(
      'A file this large can only be compared with another file — not with pasted text.'
    )
  })

  it('leaves a striped gap where a side has no line in the row', async () => {
    const added = { ...OPENED, runs: Int32Array.from([1, 0, 1, 0, 1, 0, 1, 0, 1, 1]) }
    const { desk } = streamedDesk(added)
    const viewer = mountComponent(StreamedDiffViewer, { desk })
    await viewer.settle()
    expect(viewer.findAll('.txt.ghost')).toHaveLength(1)
    expect(viewer.findAll('.txt.add')).toHaveLength(1)
  })
})
