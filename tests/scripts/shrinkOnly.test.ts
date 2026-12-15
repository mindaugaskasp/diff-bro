import { describe, expect, it } from 'vitest'
import { countDrift, listDrift } from '../../scripts/lib/shrinkOnly.mjs'

describe('listDrift', () => {
  it('is quiet when the tree is exactly what is listed', () => {
    expect(listDrift(['src/one.js', 'src/two.js'], ['src/one.js', 'src/two.js'])).toEqual({
      added: [],
      gone: []
    })
  })

  it('reports a file that is not listed', () => {
    expect(listDrift(['src/one.js'], ['src/one.js', 'src/new.js']).added).toEqual(['src/new.js'])
  })

  it('reports a listed file that has left the tree', () => {
    expect(listDrift(['src/one.js', 'src/old.js'], ['src/one.js']).gone).toEqual(['src/old.js'])
  })
})

describe('countDrift', () => {
  it('is quiet when every file measures what it is allowed', () => {
    expect(countDrift({ 'src/one.js': 3 }, { 'src/one.js': 3 })).toEqual({ grown: [], shrunk: [] })
  })

  it('reports a file that grew past its entry', () => {
    expect(countDrift({ 'src/one.js': 3 }, { 'src/one.js': 4 }).grown).toEqual([
      { file: 'src/one.js', allowed: 3, actual: 4 }
    ])
  })

  it('reports a file with no entry at all', () => {
    expect(countDrift({}, { 'src/new.js': 1 }).grown).toEqual([
      { file: 'src/new.js', allowed: 0, actual: 1 }
    ])
  })

  it('reports an entry the file has beaten, so the number has to come down', () => {
    expect(countDrift({ 'src/one.js': 3 }, { 'src/one.js': 2 }).shrunk).toEqual([
      { file: 'src/one.js', allowed: 3, actual: 2 }
    ])
  })

  it('reports an entry whose file is clean or gone', () => {
    expect(countDrift({ 'src/one.js': 3 }, {}).shrunk).toEqual([
      { file: 'src/one.js', allowed: 3, actual: 0 }
    ])
  })
})
