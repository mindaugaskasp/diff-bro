import { beforeEach, describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { useTagSections } from './subject'

const storedSections = (): unknown =>
  JSON.parse(localStorage.getItem('diffbro.tagSections') ?? 'null')

beforeEach(() => {
  localStorage.clear()
})

describe('useTagSections', () => {
  it('starts every section open, so a new tag is never hidden', () => {
    expect(useTagSections('snippets').isOpen('ops/k8s')).toBe(true)
  })

  it('remembers a closed section across a relaunch', () => {
    useTagSections('snippets').toggle('ops')
    const again = useTagSections('snippets')
    expect(again.isOpen('ops')).toBe(false)
    again.toggle('ops')
    expect(useTagSections('snippets').isOpen('ops')).toBe(true)
  })

  it('opens everything while searching, without forgetting what was closed', () => {
    const searching = ref(false)
    const sections = useTagSections('snippets', searching)
    sections.toggle('data')
    searching.value = true
    expect(sections.isOpen('data')).toBe(true)
    searching.value = false
    expect(sections.isOpen('data')).toBe(false)
  })

  it('keeps Snippets and Diffs apart', () => {
    useTagSections('snippets').toggle('ops')
    expect(useTagSections('diffs').isOpen('ops')).toBe(true)
  })

  it('keeps the closed sections of each list under its own name', () => {
    useTagSections('snippets').toggle('ops')
    useTagSections('diffs').toggle('api')
    useTagSections('diffs').toggle('web')
    expect(storedSections()).toEqual({ snippets: ['ops'], diffs: ['api', 'web'] })
  })

  it('opens everything for a plain true, too', () => {
    const sections = useTagSections('snippets', true)
    sections.toggle('ops')
    expect(sections.isOpen('ops')).toBe(true)
  })

  it('starts open over a file that does not parse, or holds no object', () => {
    localStorage.setItem('diffbro.tagSections', '{ not json')
    expect(useTagSections('snippets').isOpen('ops')).toBe(true)
    localStorage.setItem('diffbro.tagSections', 'null')
    expect(useTagSections('snippets').isOpen('ops')).toBe(true)
  })

  it('reads what an earlier run kept', () => {
    localStorage.setItem('diffbro.tagSections', JSON.stringify({ diffs: ['api'] }))
    expect(useTagSections('diffs').isOpen('api')).toBe(false)
    expect(useTagSections('snippets').isOpen('api')).toBe(true)
  })
})
