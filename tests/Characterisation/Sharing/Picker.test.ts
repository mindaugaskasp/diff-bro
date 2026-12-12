import { describe, expect, it } from 'vitest'
import { type Picker, openNetwork, openPicker } from './windowSubject'

const ANA = { fingerprint: 'aa', label: 'Ana', email: 'ana@work.io' }
const BEN = { fingerprint: 'bb', label: 'Ben' }
const CYRUS = { fingerprint: 'cc', label: 'Cy', email: 'cy@work.io' }
const KEYS = [CYRUS, BEN, ANA]

const pressOf = (picker: Picker, key: string): { isConsumed: boolean; said: string[] } => {
  const said: string[] = []
  const isConsumed = picker.isKeyConsumed(key, {
    onSubmit: () => said.push('submit'),
    onClose: () => said.push('close')
  })
  return { isConsumed, said }
}

describe('the recipient picker', () => {
  it('opens on every key, by name, with none picked', () => {
    expect(openPicker(KEYS).view()).toEqual({
      query: '',
      isEmailOnly: false,
      selected: [],
      activeIndex: 0,
      visible: ['aa', 'bb', 'cc'],
      picked: [],
      total: 3,
      isFiltered: false,
      canSubmit: false,
      hasEveryEmail: false
    })
  })

  it('opens on nothing when there are no keys', () => {
    expect(openPicker(null).view()).toMatchObject({ visible: [], total: 0, isFiltered: false })
  })

  it('opens on keys with an address only when asked', () => {
    expect(openPicker(KEYS, true).view()).toMatchObject({
      isEmailOnly: true,
      visible: ['aa', 'cc'],
      isFiltered: true
    })
    expect(openPicker(KEYS, false).view().isEmailOnly).toBe(false)
  })

  it('picks and unpicks a key, in the order of the keys and not of the picking', () => {
    const picker = openPicker(KEYS)
    picker.toggle('aa')
    picker.toggle('cc')
    expect(picker.view()).toMatchObject({
      selected: ['aa', 'cc'],
      picked: ['cc', 'aa'],
      canSubmit: true,
      hasEveryEmail: true
    })
    picker.toggle('aa')
    expect(picker.view()).toMatchObject({ selected: ['cc'], picked: ['cc'] })
    picker.toggle('')
    picker.toggle(undefined)
    expect(picker.view().selected).toEqual(['cc'])
  })

  it('says when someone picked has no address', () => {
    const picker = openPicker(KEYS)
    picker.toggle('aa')
    picker.toggle('bb')
    expect(picker.view()).toMatchObject({ canSubmit: true, hasEveryEmail: false })
  })

  it('never lets a filter hide a selection', () => {
    const picker = openPicker(KEYS)
    picker.toggle('aa')
    picker.search('cy')
    expect(picker.view()).toMatchObject({
      query: 'cy',
      visible: ['cc'],
      selected: ['aa'],
      picked: ['aa'],
      isFiltered: true,
      canSubmit: true
    })
  })

  it('starts again at the first row when the search or the address filter changes', () => {
    const picker = openPicker(KEYS)
    picker.move(2)
    picker.search('a')
    expect(picker.view().activeIndex).toBe(0)
    picker.move(1)
    picker.showEmailOnly(true)
    expect(picker.view()).toMatchObject({ activeIndex: 0, isEmailOnly: true })
    picker.showEmailOnly('yes')
    expect(picker.view().isEmailOnly).toBe(false)
  })

  it.each([[null], [undefined]])('searches for nothing when it is given %j', (query) => {
    const picker = openPicker(KEYS)
    picker.search('cy')
    picker.search(query)
    expect(picker.view()).toMatchObject({ query: '', visible: ['aa', 'bb', 'cc'] })
  })

  it('searches for a number as its digits', () => {
    const picker = openPicker([{ fingerprint: 'f7', label: 'Seven 7' }, ANA])
    picker.search(7)
    expect(picker.view()).toMatchObject({ query: '7', visible: ['f7'] })
  })

  it('moves through the rows and round the ends', () => {
    const picker = openPicker(KEYS)
    picker.move(1)
    expect(picker.view().activeIndex).toBe(1)
    picker.move(2)
    expect(picker.view().activeIndex).toBe(0)
    picker.move(-1)
    expect(picker.view().activeIndex).toBe(2)
  })

  it('stays put when there are no rows to move through', () => {
    const picker = openPicker(KEYS)
    picker.search('nobody')
    picker.move(1)
    expect(picker.view().activeIndex).toBe(0)
  })
})

describe('the picker, when the keys change under it', () => {
  it('drops a selection whose key is gone', () => {
    const picker = openPicker(KEYS)
    picker.toggle('aa')
    picker.toggle('bb')
    picker.show([ANA, CYRUS])
    picker.reconcile()
    expect(picker.view()).toMatchObject({ selected: ['aa'], total: 2 })
  })

  it('picks the key just added, once', () => {
    const picker = openPicker(KEYS)
    picker.toggle('aa')
    picker.reconcile('cc')
    picker.reconcile('cc')
    expect(picker.view().selected).toEqual(['aa', 'cc'])
  })

  it('picks the only key there is when nothing is picked', () => {
    const picker = openPicker([ANA])
    picker.reconcile()
    expect(picker.view().selected).toEqual(['aa'])
  })

  it('picks nothing by itself when there are several keys, or when the one preferred is gone', () => {
    const picker = openPicker(KEYS)
    picker.reconcile()
    expect(picker.view().selected).toEqual([])
    picker.reconcile('gone')
    expect(picker.view().selected).toEqual([])
    picker.toggle('bb')
    picker.show([BEN])
    picker.reconcile('gone')
    expect(picker.view().selected).toEqual(['bb'])
  })

  it('keeps the active row on a row that is still there', () => {
    const picker = openPicker(KEYS)
    picker.move(2)
    picker.show([ANA, BEN])
    picker.reconcile()
    expect(picker.view().activeIndex).toBe(1)
    picker.show([])
    picker.reconcile()
    expect(picker.view().activeIndex).toBe(0)
    picker.show(null)
    picker.reconcile()
    expect(picker.view()).toMatchObject({ selected: [], total: 0 })
  })
})

describe('the picker, by keyboard', () => {
  it('moves with the arrows', () => {
    const picker = openPicker(KEYS)
    expect(pressOf(picker, 'ArrowDown').isConsumed).toBe(true)
    expect(picker.view().activeIndex).toBe(1)
    expect(pressOf(picker, 'ArrowUp').isConsumed).toBe(true)
    expect(picker.view().activeIndex).toBe(0)
  })

  it('picks the active row with Space while nothing is typed', () => {
    const picker = openPicker(KEYS)
    picker.move(1)
    expect(pressOf(picker, ' ').isConsumed).toBe(true)
    expect(picker.view().selected).toEqual(['bb'])
  })

  it('leaves Space to the field while something is typed, or when there is no row', () => {
    const picker = openPicker(KEYS)
    picker.search('an')
    expect(pressOf(picker, ' ').isConsumed).toBe(false)
    expect(picker.view().selected).toEqual([])
    const empty = openPicker([])
    expect(pressOf(empty, ' ').isConsumed).toBe(false)
  })

  it('submits with Enter only when someone is picked', () => {
    const picker = openPicker(KEYS)
    expect(pressOf(picker, 'Enter')).toEqual({ isConsumed: false, said: [] })
    picker.toggle('aa')
    expect(pressOf(picker, 'Enter')).toEqual({ isConsumed: true, said: ['submit'] })
    expect(picker.isKeyConsumed('Enter', {})).toBe(true)
  })

  it('clears the search with Escape before it closes the dialog', () => {
    const picker = openPicker(KEYS)
    picker.search('an')
    expect(pressOf(picker, 'Escape')).toEqual({ isConsumed: true, said: [] })
    expect(picker.view().query).toBe('')
    expect(pressOf(picker, 'Escape')).toEqual({ isConsumed: true, said: ['close'] })
    expect(picker.isKeyConsumed('Escape')).toBe(true)
  })

  it.each([['a'], ['Tab'], ['Home']])('leaves the key %j alone', (key) => {
    expect(pressOf(openPicker(KEYS), key)).toEqual({ isConsumed: false, said: [] })
  })
})

describe('who can be reached on the network', () => {
  const online = { isEnabled: true, isOnline: true, reachable: ['aa', 'bb'] }

  it('offers the network while sharing on it is on, and says who can be reached', () => {
    const network = openNetwork(online, { selected: ['aa'] })
    expect(network.view()).toEqual({
      isOffered: true,
      reachable: ['aa', 'bb'],
      noteKey: null,
      selected: ['aa']
    })
  })

  it('does not offer it for a diff while sharing on the network is off', () => {
    const off = { ...online, isEnabled: false }
    expect(openNetwork(off, { selected: ['zz'] }).view()).toEqual({
      isOffered: false,
      reachable: null,
      noteKey: null,
      selected: ['zz']
    })
  })

  it('always offers it for a snippet, which goes no other way', () => {
    const off = { ...online, isEnabled: false }
    expect(openNetwork(off, { selected: [], isSnippet: true }).view()).toMatchObject({
      isOffered: true,
      reachable: ['aa', 'bb']
    })
  })

  it('unpicks whoever cannot be reached when the dialog opens, saying nothing', () => {
    const network = openNetwork(online, { selected: ['aa', 'cc'] })
    expect(network.view()).toMatchObject({ selected: ['aa'], noteKey: null })
  })

  it('says so when the last one picked drops off the network', async () => {
    const network = openNetwork(online, { selected: ['aa'] })
    await network.change({ reachable: ['bb'] })
    expect(network.view()).toMatchObject({ selected: [], noteKey: 'lan.share.dropped' })
  })

  it('says nothing while someone picked is still there, or once someone is picked again', async () => {
    const network = openNetwork(online, { selected: ['aa', 'bb'] })
    await network.change({ reachable: ['bb'] })
    expect(network.view()).toMatchObject({ selected: ['bb'], noteKey: null })
    await network.change({ reachable: [] })
    expect(network.view().noteKey).toBe('lan.share.dropped')
    await network.select(['bb'])
    expect(network.view().noteKey).toBeNull()
    await network.select([])
    expect(network.view().noteKey).toBeNull()
  })

  it('says there is no network before it says who dropped', async () => {
    const network = openNetwork(online, { selected: ['aa'] })
    await network.change({ isOnline: false, reachable: [] })
    expect(network.view()).toMatchObject({ noteKey: 'lan.share.noNetwork', selected: [] })
    await network.change({ isOnline: true })
    expect(network.view().noteKey).toBe('lan.share.dropped')
  })

  it('unpicks no one when the network stops being offered', async () => {
    const network = openNetwork(online, { selected: ['aa'] })
    await network.change({ isEnabled: false })
    expect(network.view()).toEqual({
      isOffered: false,
      reachable: null,
      noteKey: null,
      selected: ['aa']
    })
  })
})
