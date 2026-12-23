import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import DiffImageDialog from '../../../../../src/Modules/ImageExport/Renderer/Components/DiffImageDialog.vue'
import type { Picture } from '../../../../../src/Modules/ImageExport/Renderer/ImageExportStore'
import { type Mounted, mountComponent } from '../../../../Shared/Ui/mountComponent'
import { type CameraScript, type Studio, openStudio } from './imageExportStudio'

type Dialog = Omit<Mounted<object>, 'setProps' | 'pinia'>

const PICTURE: Picture = {
  id: null,
  name: 'left.txt ↔ right.txt',
  subject: 'diff',
  previewUrl: 'blob:preview',
  width: 800,
  height: 600,
  hiddenColumns: 0
}

function openDialog(changes: Partial<Picture> = {}, script: CameraScript = {}): [Dialog, Studio] {
  const studio = openStudio(script)
  const picture = { ...PICTURE, ...changes }
  studio.store.picture = picture
  const { root, emissions, find, findAll, settle, unmount } = mountComponent(DiffImageDialog, {
    store: studio.store,
    picture
  })
  return [{ root, emissions, find, findAll, settle, unmount }, studio]
}

const notes = (dialog: Dialog): string[] =>
  dialog.findAll('.dialog-note').map((note) => note.textContent.replaceAll(/\s+/g, ' ').trim())

const button = (dialog: Dialog, label: string): HTMLButtonElement => {
  const found = dialog
    .findAll('.dialog-actions button')
    .find((candidate) => candidate.textContent.trim() === label)
  if (!(found instanceof HTMLButtonElement)) throw new Error(`no ${label} button`)
  return found
}

type Pending = Dialog & {
  readonly develop: (picture: Picture) => Promise<void>
}

// The preview as it opens: no picture yet.
function openPending(): [Pending, Studio] {
  const studio = openStudio()
  studio.store.isPending = true
  const { setProps, ...dialog } = mountComponent(DiffImageDialog, {
    store: studio.store,
    picture: null
  })
  const develop = async (picture: Picture): Promise<void> => setProps({ picture })
  return [{ ...dialog, develop }, studio]
}

const shape = (dialog: Dialog): string[] =>
  dialog.findAll('.shot-frame > *').map((row) => row.className)

describe('DiffImageDialog, while its picture is taken', () => {
  it('says so in the size line, over an empty well, with only Close to press', () => {
    const [dialog] = openPending()
    expect(dialog.find('h3').textContent).toBe('Export as image')
    expect(notes(dialog)).toEqual(['Taking the picture…'])
    expect(dialog.find('.shot').getAttribute('aria-busy')).toBe('true')
    expect(dialog.findAll('.shot img')).toEqual([])
    expect(
      ['Close', 'Export PNG…', 'Copy image'].map((label) => button(dialog, label).disabled)
    ).toEqual([false, true, true])
  })

  it('fills in where it stands: the same rows, the picture, and both actions', async () => {
    const [dialog] = openPending()
    const before = shape(dialog)
    await dialog.develop(PICTURE)
    expect(shape(dialog)).toEqual(before)
    expect(dialog.find('.shot').getAttribute('aria-busy')).toBe('false')
    expect(dialog.find('.shot img', HTMLImageElement).getAttribute('src')).toBe('blob:preview')
    expect(notes(dialog)).toEqual(['A 800 × 600 screenshot of the diff view as it is right now.'])
    expect(['Export PNG…', 'Copy image'].map((label) => button(dialog, label).disabled)).toEqual([
      false,
      false
    ])
  })

  it('hands focus to Copy image once it can act, unless the person moved it', async () => {
    const [dialog] = openPending()
    expect(document.activeElement).toBe(dialog.find('.dialog'))
    await dialog.develop(PICTURE)
    expect(document.activeElement).toBe(button(dialog, 'Copy image'))
    dialog.unmount()
    const [moved] = openPending()
    button(moved, 'Close').focus()
    await moved.develop(PICTURE)
    expect(document.activeElement).toBe(button(moved, 'Close'))
  })

  it('stays out of the shot for as long as the shutter is open', async () => {
    const [dialog, studio] = openPending()
    const backdrop = dialog.find('.dialog-backdrop')
    expect(backdrop.className).toBe('dialog-backdrop shot-dialog')
    studio.store.isCapturing = true
    await nextTick()
    expect(backdrop.className).toBe('dialog-backdrop shot-dialog out-of-shot')
  })

  it('closes on its Close, and no longer waits', () => {
    const [dialog, studio] = openPending()
    button(dialog, 'Close').click()
    expect([studio.store.isPending, studio.forgets()]).toEqual([false, 1])
  })
})

describe('DiffImageDialog', () => {
  it('keeps its actions in the ordinary row: Close, Export PNG…, then the primary Copy image', () => {
    const [dialog] = openDialog()
    const actions = dialog.findAll('.dialog-actions > button')
    expect(actions.map((action) => action.textContent.trim())).toEqual([
      'Close',
      'Export PNG…',
      'Copy image'
    ])
    expect(actions.map((action) => action.className)).toEqual([
      'btn btn-ghost',
      'btn',
      'btn btn-primary'
    ])
  })

  it('previews a picture of the diff with its size', () => {
    const [dialog] = openDialog()
    expect(dialog.find('h3').textContent).toBe('Export as image')
    const image = dialog.find('.shot img', HTMLImageElement)
    expect(image.getAttribute('src')).toBe('blob:preview')
    expect(image.alt).toBe('Diff view of left.txt ↔ right.txt')
    expect(notes(dialog)).toEqual(['A 800 × 600 screenshot of the diff view as it is right now.'])
  })

  it('words a snippet picture, and warns of columns it could not reach', () => {
    const [dialog] = openDialog({ subject: 'snippet', name: 'Query', hiddenColumns: 2 })
    expect(dialog.find('.shot img', HTMLImageElement).alt).toBe('Snippet: Query')
    expect(notes(dialog)).toEqual([
      'About 2 more screens of columns sit off the right edge and aren’t in the picture. Widen the window to take them in.',
      'A 800 × 600 screenshot of this snippet.'
    ])
  })

  it('words a diagram picture, and says where to raise the height it stopped at', () => {
    const [dialog] = openDialog({ subject: 'diagram', name: 'Flow', isTruncated: true })
    expect(dialog.find('.shot img', HTMLImageElement).alt).toBe('Diagram: Flow')
    expect(dialog.find('.warn strong').textContent).toBe('Diff image height')
    expect(notes(dialog)).toEqual([
      'This diagram was longer than the export height — the picture stops partway down. Raise Diff image height in Settings ▸ Limits to capture more.',
      'A 800 × 600 screenshot of this diagram.'
    ])
  })

  it('keeps the status line last, under both warnings', () => {
    const [dialog] = openDialog({ hiddenColumns: 1, isTruncated: true })
    const classes = dialog.findAll('.shot-frame > *').map((part) => part.className)
    expect(classes).toEqual([
      'shot',
      'dialog-note warn',
      'dialog-note warn',
      'dialog-note shot-status'
    ])
    expect(dialog.find('.shot-status').getAttribute('role')).toBe('status')
  })

  it('holds both buttons while copying, then shows the copy landed', async () => {
    const [dialog, studio] = openDialog()
    button(dialog, 'Copy image').click()
    await nextTick()
    expect(button(dialog, 'Copy image').disabled).toBe(true)
    expect(button(dialog, 'Export PNG…').disabled).toBe(true)
    studio.settleCopy()
    await dialog.settle()
    expect(button(dialog, 'Copied').disabled).toBe(false)
    expect(studio.notices).toEqual(['Diff image copied to clipboard.'])
  })

  it('shows no tick when the copy is refused', async () => {
    const [dialog, studio] = openDialog({}, { isCopyRefused: true })
    button(dialog, 'Copy image').click()
    studio.settleCopy()
    await dialog.settle()
    expect(button(dialog, 'Copy image').disabled).toBe(false)
    expect(studio.notices).toEqual(['Could not copy the image.'])
  })

  it('saves the picture under its name', async () => {
    const [dialog, studio] = openDialog()
    button(dialog, 'Export PNG…').click()
    await dialog.settle()
    expect(studio.savedAs).toEqual(['left.txt ↔ right.txt'])
    expect(button(dialog, 'Export PNG…').disabled).toBe(false)
  })

  it('closes from its own Close and from the header, letting main forget the picture', async () => {
    const [dialog, studio] = openDialog()
    button(dialog, 'Close').click()
    expect(studio.store.picture).toBeNull()
    dialog.find('button.dialog-close').click()
    await dialog.settle()
    expect(studio.forgets()).toBe(2)
  })
})
