import { beforeEach, describe, expect, it } from 'vitest'
import { TAG_PALETTE } from './rulesSubject'
import { type Scene, openScene } from './sceneSubject'

const MAX_TAGS = 20

let scene: Scene

beforeEach(() => {
  scene = openScene()
})

describe('the tag field', () => {
  it('starts with the tags the snippet carries, as a copy of them', () => {
    const initial = ['ops']
    const field = scene.tagField(initial)
    field.add('db')
    expect(field.tags()).toEqual(['ops', 'db'])
    expect(initial).toEqual(['ops'])
    expect(scene.tagField().tags()).toEqual([])
  })

  it('adds what was typed cleaned, once, and empties the box', () => {
    const field = scene.tagField()
    field.input(' Ops ')
    field.add(field.input())
    field.input('ops')
    field.add('OPS')
    field.input('gone')
    field.add('   ')
    expect(field.tags()).toEqual(['ops'])
    expect(field.input()).toBe('')
  })

  it('takes no more once the snippet has twenty', () => {
    const full = Array.from({ length: MAX_TAGS }, (_unused, index) => `t${index.toString()}`)
    const field = scene.tagField(full)
    expect(field.canAddMore()).toBe(false)
    field.input('more')
    field.add('more')
    expect(field.tags()).toHaveLength(MAX_TAGS)
    expect(field.input()).toBe('more')
    expect(scene.tagField(full.slice(1)).canAddMore()).toBe(true)
  })

  it('refuses a tag nested past three levels, says how deep it may go, and keeps what was typed', async () => {
    const field = scene.tagField()
    field.input('ops/k8s/prod/eu')
    field.add(field.input())
    expect(field.tags()).toEqual([])
    expect(field.tooDeep()).toBe('ops/k8s/prod')
    expect(field.input()).toBe('ops/k8s/prod/eu')
    field.input('ops/k8s/prod')
    await field.untilSettled()
    expect(field.tooDeep()).toBe('')
    field.add(field.input())
    expect(field.tags()).toEqual(['ops/k8s/prod'])
  })

  it('commits what was typed on Enter, Space or a comma, and on leaving the field', () => {
    const field = scene.tagField()
    for (const [typed, key] of [
      ['one', 'Enter'],
      ['two', ' '],
      ['three', ',']
    ] as const) {
      field.input(typed)
      expect(field.isKeyTaken(key)).toBe(true)
    }
    field.input('four')
    field.blur()
    expect(field.tags()).toEqual(['one', 'two', 'three', 'four'])
    field.input('  ')
    expect(field.isKeyTaken('Enter')).toBe(true)
    field.blur()
    expect(field.tags()).toHaveLength(4)
    expect(field.isKeyTaken('a')).toBe(false)
  })

  it('takes the last tag off on Backspace in an empty box, and never while something is typed', () => {
    const field = scene.tagField(['one', 'two'])
    field.input('x')
    field.isKeyTaken('Backspace')
    expect(field.tags()).toEqual(['one', 'two'])
    field.input('')
    expect(field.isKeyTaken('Backspace')).toBe(false)
    expect(field.tags()).toEqual(['one'])
  })

  it('leaves the last tag alone on Backspace while it is out of sight', () => {
    const field = scene.tagField(['one', 'two', 'three'], 2)
    field.isKeyTaken('Backspace')
    expect(field.tags()).toHaveLength(3)
    field.remove('two')
    field.isKeyTaken('Backspace')
    expect(field.tags()).toEqual(['one'])
  })

  it('removes a tag by name', () => {
    const field = scene.tagField(['one', 'two'])
    field.remove('one')
    field.remove('unknown')
    expect(field.tags()).toEqual(['two'])
  })

  it('shows what the tags would be with what is typed, without adding it', () => {
    const field = scene.tagField(['ops'])
    field.input(' DB ')
    expect(field.tagsWithTyped()).toEqual(['ops', 'db'])
    field.input('ops')
    expect(field.tagsWithTyped()).toEqual(['ops'])
    field.input('')
    expect(field.tagsWithTyped()).toEqual(['ops'])
    expect(field.tags()).toEqual(['ops'])
  })
})

describe("the tag field's colours and suggestions", () => {
  it('shows a known tag in its colour, a new one in the next colour no tag has, and anything else dim', async () => {
    await scene.library.create({ name: 'a', content: 'x', language: 'plaintext', tags: ['known'] })
    const field = scene.tagField()
    field.add('fresh')
    field.add('second')
    expect(field.colorFor('known')).toBe(TAG_PALETTE[0])
    expect(field.colorFor('fresh')).toBe(TAG_PALETTE[1])
    expect(field.colorFor('second')).toBe(TAG_PALETTE[2])
    expect(field.colorFor('unknown')).toBe('var(--text-dim)')
  })

  it('writes nothing to the registry until a save, and hands the save only the new colours', async () => {
    await scene.library.create({ name: 'a', content: 'x', language: 'plaintext', tags: ['known'] })
    const field = scene.tagField(['known'])
    field.add('fresh')
    field.add('dropped')
    field.remove('dropped')
    expect(field.newColors()).toEqual({ fresh: TAG_PALETTE[1] })
    expect(Object.keys(scene.library.state().tags)).toEqual(['known'])
  })

  it('falls back to the first colour once every colour is taken', () => {
    const field = scene.tagField()
    scene.library.registerTags(TAG_PALETTE.map((_color, index) => `t${index.toString()}`))
    field.add('late')
    expect(field.colorFor('late')).toBe(TAG_PALETTE[0])
  })

  it('suggests the tags in use that are not applied and hold what is typed, the most recent first', async () => {
    const { library } = scene
    for (const tag of ['alpha', 'beta', 'alphabet']) {
      await library.create({ name: tag, content: 'x', language: 'plaintext', tags: [tag] })
    }
    const field = scene.tagField(['beta'])
    expect(field.suggestions()).toEqual(['alphabet', 'alpha'])
    field.input(' ALPHAB ')
    expect(field.suggestions()).toEqual(['alphabet'])
    field.input('zzz')
    expect(field.suggestions()).toEqual([])
  })

  it('suggests eight at most', async () => {
    const tags = Array.from({ length: 10 }, (_unused, index) => `tag${index.toString()}`)
    await scene.library.create({ name: 'many', content: 'x', language: 'plaintext', tags })
    expect(scene.tagField().suggestions()).toHaveLength(8)
  })
})
