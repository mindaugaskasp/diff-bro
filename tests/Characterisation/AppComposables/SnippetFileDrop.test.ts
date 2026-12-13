import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { installMain, removeMain } from './desk'
import { type DragPress, useFileTextDrop, useSnippetFileDrop } from './subject'

type OpenSnippet = (draft: object, title: string) => void
type ReadFile = (path: string) => Promise<object | null>

const dropOf = (file: object | null): DragPress => ({
  dataTransfer: { files: file ? [file] : [] }
})

const main = {
  getPathForFile: vi.fn<(file: object) => string>(),
  readFile: vi.fn<ReadFile>()
}

beforeEach(() => {
  main.getPathForFile = vi.fn<(file: object) => string>(() => '/work/deploy.yaml')
  main.readFile = vi.fn<ReadFile>(async () =>
    Promise.resolve({ content: 'kind: Deployment', name: 'deploy.yaml', path: '/work/deploy.yaml' })
  )
  installMain({ getPathForFile: main.getPathForFile, readFile: main.readFile })
})
afterEach(() => {
  removeMain()
})

describe('useSnippetFileDrop', () => {
  it('opens a dropped file as a new unsaved snippet tab, named after the file', async () => {
    const openSnippet = vi.fn<OpenSnippet>()
    const { onDropFile } = useSnippetFileDrop({ openSnippet })
    await onDropFile(dropOf({}))
    expect(openSnippet).toHaveBeenCalledTimes(1)
    const [draft, title] = openSnippet.mock.calls[0] ?? []
    expect(title).toBe('deploy.yaml')
    expect(draft).toMatchObject({
      id: null,
      initialName: 'deploy.yaml',
      initialContent: 'kind: Deployment',
      openedPath: '/work/deploy.yaml'
    })
  })

  it('opens nothing when the drop carries no file or the read fails', async () => {
    const openSnippet = vi.fn<OpenSnippet>()
    const { onDropFile } = useSnippetFileDrop({ openSnippet })
    await onDropFile(dropOf(null))
    main.readFile.mockResolvedValueOnce({ error: 'too large' })
    await onDropFile(dropOf({}))
    expect(openSnippet).not.toHaveBeenCalled()
  })
})

describe('useFileTextDrop', () => {
  it('hands the file’s text, name and path to the input', async () => {
    const apply = vi.fn<(content: string, name: string, path: string) => void>()
    await useFileTextDrop(apply).onDropFile(dropOf({}))
    expect(apply).toHaveBeenCalledWith('kind: Deployment', 'deploy.yaml', '/work/deploy.yaml')
    expect(main.readFile).toHaveBeenCalledWith('/work/deploy.yaml')
  })

  it('reads nothing for a file main gives no path for', async () => {
    main.getPathForFile.mockReturnValueOnce('')
    const apply = vi.fn<(content: string, name: string, path: string) => void>()
    await useFileTextDrop(apply).onDropFile(dropOf({}))
    expect([apply.mock.calls, main.readFile.mock.calls]).toEqual([[], []])
  })

  it('takes an empty file, and nothing from a read with no text or no answer', async () => {
    const apply = vi.fn<(content: string, name: string, path: string) => void>()
    const { onDropFile } = useFileTextDrop(apply)
    main.readFile.mockResolvedValueOnce({ content: '', name: 'empty.txt', path: '/e' })
    await onDropFile(dropOf({}))
    main.readFile.mockResolvedValueOnce({ name: 'odd.bin', path: '/o' })
    await onDropFile(dropOf({}))
    main.readFile.mockResolvedValueOnce(null)
    await onDropFile(dropOf({}))
    expect(apply.mock.calls).toEqual([['', 'empty.txt', '/e']])
  })

  it('does nothing for a drop with no transfer at all', async () => {
    const apply = vi.fn<(content: string, name: string, path: string) => void>()
    await useFileTextDrop(apply).onDropFile({})
    expect(main.getPathForFile).not.toHaveBeenCalled()
  })
})
