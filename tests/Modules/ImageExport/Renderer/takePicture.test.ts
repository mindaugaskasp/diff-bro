import { afterEach, describe, expect, it } from 'vitest'
import { type Studio, openStudio } from '../../../Characterisation/ImageExport/pictureSubject'
import { registerScroller } from '../../../Characterisation/ImageExport/shotSubject'

afterEach(() => {
  registerScroller(null)
  document.body.replaceChildren()
})

const fileAt = (name: string): { path: string; name: string; content: string } => ({
  path: `/tmp/${name}`,
  name,
  content: name
})

const SAVED = { mode: 'files', left: fileAt('saved-l.txt'), right: fileAt('saved-r.txt') }
const DEPLOY = { name: 'Deploy steps', content: '{ "a": 1 }', language: 'json' }

function studioOnScreen(): Studio {
  const studio = openStudio()
  studio.stageColumn()
  studio.comparison.receive('left', fileAt('a.txt'))
  studio.comparison.receive('right', fileAt('b.txt'))
  return studio
}

interface Moment {
  readonly step: string
  readonly frame: number
  readonly isPending: boolean
  readonly isCapturing: boolean
  readonly hasPicture: boolean
}

// What the store says as the still frame is laid, at each shot, and as the frame lifts.
function momentsOf(studio: Studio): Moment[] {
  const moments: Moment[] = []
  const note = (step: string): void => {
    moments.push({
      step,
      frame: studio.frames(),
      isPending: studio.isPending(),
      isCapturing: studio.isCapturing(),
      hasPicture: studio.picture() !== null
    })
  }
  Object.assign(studio.camera, {
    onStill: note,
    onShot: (): void => {
      note('shot')
    }
  })
  return moments
}

describe('the preview of a picture being taken', () => {
  it('opens the moment the picture is asked for, before main is asked anything', async () => {
    const studio = studioOnScreen()
    const taking = studio.exportCurrent()
    expect([studio.isPending(), studio.picture()]).toEqual([true, null])
    expect([studio.camera.still, studio.camera.captured]).toEqual([[], []])
    await taking
    expect([studio.isPending(), studio.picture()?.name]).toEqual([false, 'a.txt ↔ b.txt'])
  })

  it('is in the still frame, out of the shot, and holds its picture before the frame lifts', async () => {
    const studio = studioOnScreen()
    const moments = momentsOf(studio)
    await studio.exportCurrent()
    expect(moments).toEqual([
      { step: 'freeze', frame: 4, isPending: true, isCapturing: false, hasPicture: false },
      { step: 'shot', frame: 8, isPending: true, isCapturing: true, hasPicture: false },
      { step: 'thaw', frame: 12, isPending: false, isCapturing: false, hasPicture: true }
    ])
  })

  it('is painted before a saved comparison is opened under it', async () => {
    const studio = studioOnScreen()
    const id = studio.keepDiff('Nightly config', SAVED)
    const seen: unknown[] = []
    studio.onFrame = (frame): void => {
      if (frame <= 3) seen.push([frame, studio.isPending(), studio.comparison.left?.name])
    }
    const taking = studio.exportSaved(id)
    expect(studio.isPending()).toBe(true)
    await taking
    expect(seen).toEqual([
      [1, true, 'a.txt'],
      [2, true, 'a.txt'],
      [3, true, 'saved-l.txt']
    ])
  })

  it('is painted before a snippet is put on its stage, with its text already read', async () => {
    const studio = openStudio()
    studio.stageColumn()
    const seen: unknown[] = []
    studio.onFrame = (frame): void => {
      if (frame <= 3) seen.push([frame, studio.isPending(), studio.snippetReads()])
      if (frame === 3) seen.push(studio.snippetStage()?.name)
      if (frame === 5) studio.markStagePainted()
    }
    const taking = studio.exportSnippet(studio.addSnippet(DEPLOY))
    expect([studio.isPending(), studio.snippetStage()]).toEqual([true, null])
    await taking
    expect(seen).toEqual([[1, true, 1], [2, true, 1], [3, true, 1], 'Deploy steps'])
  })

  it('waits over a saved comparison drawn afresh, and lifts over what was on screen', async () => {
    const studio = studioOnScreen()
    const id = studio.keepDiff('Nightly config', SAVED)
    const before = studio.comparison.diffRevision
    studio.onFrame = (frame): void => {
      if (frame === 20) studio.comparison.markDrawn()
    }
    const seen: unknown[] = []
    studio.camera.onStill = (held): void =>
      void seen.push([
        held,
        studio.frames(),
        studio.comparison.left?.name,
        studio.comparison.diffRevision - before
      ])
    await studio.exportSaved(id)
    expect(seen).toEqual([
      ['freeze', 22, 'saved-l.txt', 1],
      ['thaw', 30, 'a.txt', 1]
    ])
    expect(studio.picture()).toMatchObject({ id, name: 'Nightly config' })
  })

  it('waits over a snippet’s painted stage, and lifts once the stage is down', async () => {
    const studio = openStudio()
    studio.stageColumn()
    studio.onFrame = (frame): void => {
      if (frame === 30) studio.markStagePainted()
    }
    const seen: unknown[] = []
    studio.camera.onStill = (held): void =>
      void seen.push([held, studio.isPending(), studio.snippetStage()?.isReady ?? null])
    await studio.exportSnippet(studio.addSnippet(DEPLOY))
    expect(seen).toEqual([
      ['freeze', true, true],
      ['thaw', false, null]
    ])
  })

  it('holds one still frame over a tall walk, lifted after the join', async () => {
    const studio = openStudio()
    studio.stageColumn(undefined, { top: 140, height: 500 })
    studio.comparison.receive('left', fileAt('a.txt'))
    studio.comparison.receive('right', fileAt('b.txt'))
    const held = { scrollTop: 700 }
    registerScroller({
      contentHeight: () => 2000,
      viewportHeight: () => 500,
      scrollTop: () => held.scrollTop,
      scrollTo: (top): void => {
        held.scrollTop = top
      },
      selection: () => null,
      viewportElement: () => null
    })
    const seen: unknown[] = []
    studio.camera.onStill = (step): void =>
      void seen.push([step, studio.camera.slices.length, studio.camera.stitches, held.scrollTop])
    await studio.exportCurrent()
    expect(seen).toEqual([
      ['freeze', 0, 0, 700],
      ['thaw', 4, 1, 700]
    ])
  })
})

describe('a picture that could not be taken', () => {
  it('closes the waiting preview, says so, and lifts the still frame', async () => {
    const studio = studioOnScreen()
    studio.camera.capture = { refusal: 'bad-rect' }
    const moments = momentsOf(studio)
    await studio.exportCurrent()
    expect(moments.map((moment) => [moment.step, moment.isPending])).toEqual([
      ['freeze', true],
      ['shot', true],
      ['thaw', false]
    ])
    expect([studio.picture(), studio.isPending()]).toEqual([null, false])
    expect(studio.notice()).toContain('Could not take a picture')
  })

  it('lifts the still frame where the channel itself fails', async () => {
    const studio = studioOnScreen()
    studio.camera.capture = new Error('the channel broke')
    await studio.exportCurrent()
    expect(studio.camera.still.map((step) => step.held)).toEqual(['freeze', 'thaw'])
    expect([studio.isPending(), studio.isCapturing()]).toEqual([false, false])
  })

  it('lays no still frame over a diagram that would not draw', async () => {
    const studio = openStudio()
    studio.stageColumn()
    studio.onFrame = (frame): void => {
      if (frame === 4) studio.markStageFailed()
    }
    const broken = { name: 'Broken', content: 'flowchart ???', language: 'mermaid' }
    await studio.exportSnippet(studio.addSnippet(broken))
    expect(studio.camera.still.map((step) => step.held)).toEqual(['thaw'])
    expect([studio.isPending(), studio.snippetStage()]).toEqual([false, null])
    expect(studio.notice()).toContain('could not be rendered')
  })

  it('opens no preview for what is refused without a look at it', async () => {
    const studio = openStudio()
    studio.stageColumn()
    const secret = studio.addSnippet({ ...DEPLOY, isSecret: true })
    const opened: boolean[] = []
    for (const refused of [
      studio.exportSnippet(secret),
      studio.exportSnippet('no-such-snippet'),
      studio.exportSaved('no-such-diff'),
      studio.exportCurrent()
    ]) {
      opened.push(studio.isPending())
      await refused
    }
    expect([opened, studio.isPending()]).toEqual([[false, false, false, false], false])
    expect([studio.frames(), studio.camera.still]).toEqual([0, []])
  })

  it('opens no preview for a saved comparison already past its expiry, and says so', async () => {
    const studio = openStudio()
    studio.stageColumn()
    const expired = studio.keepDiff('Nightly config', SAVED)
    studio.expireDiff(expired)
    const refused = studio.exportSaved(expired)
    expect(studio.isPending()).toBe(false)
    await refused
    expect(studio.notice()).toContain('expired or could not be decrypted')
    expect([studio.frames(), studio.camera.still, studio.picture()]).toEqual([0, [], null])
  })

  it('closes the preview before a frame is painted where what was asked for will not open', async () => {
    const studio = openStudio()
    studio.stageColumn()
    const broken = studio.keepDiff('Nightly config', SAVED)
    studio.breakDiff(broken)
    const unread = studio.addSnippet({ ...DEPLOY, content: null })
    const painted: boolean[] = []
    studio.onFrame = (): void => void painted.push(studio.isPending())
    const notices: unknown[] = []
    await studio.exportSaved(broken)
    notices.push(studio.notice())
    await studio.exportSnippet(unread)
    notices.push(studio.notice())
    expect(notices).toEqual([
      expect.stringContaining('expired or could not be decrypted'),
      expect.stringContaining('could not be opened')
    ])
    expect(painted.includes(true)).toBe(false)
    expect([studio.isPending(), studio.picture(), studio.snippetStage()]).toEqual([
      false,
      null,
      null
    ])
    expect([studio.camera.captured, studio.camera.still.map((step) => step.held)]).toEqual([
      [],
      ['thaw', 'thaw']
    ])
  })

  it('says nothing of what would not open once its preview is closed', async () => {
    const studio = openStudio()
    studio.stageColumn()
    const broken = studio.keepDiff('Nightly config', SAVED)
    studio.breakDiff(broken)
    const refused = studio.exportSaved(broken)
    studio.close()
    await refused
    expect([studio.notice(), studio.isPending()]).toEqual([null, false])
  })
})

describe('a preview closed while its picture is taken', () => {
  it('drops the picture when it comes, in main too, and says nothing', async () => {
    const studio = studioOnScreen()
    studio.camera.onShot = (): void => {
      studio.close()
    }
    await studio.exportCurrent()
    expect([studio.picture(), studio.isPending(), studio.notice()]).toEqual([null, false, null])
    expect(studio.camera.forgets).toBe(2)
    expect(studio.camera.still.map((step) => step.held)).toEqual(['freeze', 'thaw'])
  })

  it('takes no picture at all where it closes before the still frame', async () => {
    const studio = studioOnScreen()
    const id = studio.keepDiff('Nightly config', SAVED)
    studio.onFrame = (frame): void => {
      if (frame === 1) studio.close()
    }
    await studio.exportSaved(id)
    expect(studio.comparison.left?.name).toBe('a.txt')
    expect([studio.camera.captured, studio.camera.still.map((step) => step.held)]).toEqual([
      [],
      ['thaw']
    ])
    expect([studio.picture(), studio.notice()]).toEqual([null, null])
  })

  it('lays no still frame where it closes while a saved comparison is opened', async () => {
    const studio = studioOnScreen()
    const id = studio.keepDiff('Nightly config', SAVED)
    studio.onFrame = (frame): void => {
      if (frame === 5) studio.close()
      if (frame === 8) studio.comparison.markDrawn()
    }
    await studio.exportSaved(id)
    expect(studio.camera.still.map((step) => step.held)).toEqual(['thaw'])
    expect([studio.comparison.left?.name, studio.notice()]).toEqual(['a.txt', null])
  })

  it('says nothing of a shot that failed after it closed', async () => {
    const studio = studioOnScreen()
    studio.camera.capture = { refusal: 'bad-rect' }
    studio.camera.onShot = (): void => {
      studio.close()
    }
    await studio.exportCurrent()
    expect(studio.notice()).toBeNull()
  })
})

describe('a picture asked for while another is being taken', () => {
  it('waits its turn: each walk has the still frame to itself', async () => {
    const studio = studioOnScreen()
    const seen: string[] = []
    studio.camera.onStill = (held): void => void seen.push(held)
    studio.camera.onShot = (): void => void seen.push('shot')
    await Promise.all([studio.exportCurrent(), studio.exportCurrent(), studio.exportCurrent()])
    const walk = ['freeze', 'shot', 'thaw']
    expect(seen).toEqual([...walk, ...walk, ...walk])
  })

  it('is given up where the one before it never ends', async () => {
    const studio = studioOnScreen()
    const waiting: Promise<void>[] = []
    studio.onFrame = (frame): void => {
      if (frame === 1) waiting.push(studio.exportCurrent())
    }
    const unpainted = studio.exportSnippet(studio.addSnippet(DEPLOY))
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(waiting).toHaveLength(1)
    await Promise.all(waiting)
    expect(studio.camera.captured).toEqual([])
    expect(studio.snippetStage()).not.toBeNull()
    await unpainted
    expect(studio.picture()?.name).toBe('Deploy steps')
  })
})
