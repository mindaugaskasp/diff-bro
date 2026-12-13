import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useSnippetStore } from '../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { freshDesk, removeMain } from './desk'
import { useSnippetNameComplete } from './subject'

beforeEach(async () => {
  freshDesk()
  const snippets = useSnippetStore()
  await snippets.create({ name: 'Deploy notes', content: 'a', shouldMark: false })
  await snippets.create({ name: 'Deploy keys', content: 'b', isSecret: true, shouldMark: false })
  await snippets.create({ name: 'Release check', content: 'c', shouldMark: false })
})
afterEach(() => {
  removeMain()
})

const tabPress = (): {
  key: string
  ['shiftKey']: boolean
  ['ctrlKey']: boolean
  ['altKey']: boolean
  ['metaKey']: boolean
  ['isComposing']: boolean
  preventDefault: ReturnType<typeof vi.fn<() => void>>
} => ({
  key: 'Tab',
  shiftKey: false,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  isComposing: false,
  preventDefault: vi.fn<() => void>()
})

describe('completing a snippet’s name against the library', () => {
  it('offers the rest of a saved name, never a secret one', () => {
    const name = ref('dep')
    expect(useSnippetNameComplete(name).ghost.value).toBe('loy notes')
  })

  it('follows the library as it grows', async () => {
    const name = ref('Rel')
    const complete = useSnippetNameComplete(name)
    expect(complete.ghost.value).toBe('ease check')
    await useSnippetStore().create({ name: 'Release train', content: 'd', shouldMark: false })
    expect(complete.ghost.value).toBe('ease ')
  })

  it('offers nothing while the field is read-only', () => {
    const readonly = ref(true)
    const complete = useSnippetNameComplete(ref('dep'), readonly)
    expect(complete.ghost.value).toBe('')
    readonly.value = false
    expect(complete.ghost.value).toBe('loy notes')
  })

  it('accepts the rest with Tab', () => {
    const name = ref('Rel')
    const pressed = tabPress()
    useSnippetNameComplete(name).onKeydown(pressed)
    expect([name.value, pressed.preventDefault.mock.calls.length]).toEqual(['Release check', 1])
  })
})
