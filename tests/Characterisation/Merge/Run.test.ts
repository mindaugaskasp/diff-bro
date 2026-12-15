import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  type Repository,
  conflictedRepository,
  removeFolders,
  temporaryFolder
} from './repositories'
import { type App, openApp, takenVerdict } from './runSubject'

afterEach(() => {
  removeFolders()
  vi.restoreAllMocks()
})

const textAt = (path: string): string => readFileSync(path, 'utf8')
const OURS = (name: string): string => `top\nours ${name}\nbottom\n`
const THEIRS = (name: string): string => `top\ntheirs ${name}\nbottom\n`
const OPEN_ROW = (name: string, dir = ''): object => ({ name, dir, tally: 1, state: 'open' })
const DONE_ROW = (name: string): object => ({ name, dir: '', tally: 0, state: 'done' })

// A run under way: git has launched the tool for alpha, the first of two.
async function walking(): Promise<{ app: App; repo: Repository; alpha: string; beta: string }> {
  const repo = conflictedRepository()
  const app = await openApp()
  const [alpha, beta] = [repo.pathOf('alpha.txt'), repo.pathOf('beta.txt')]
  await app.launch(alpha)
  return { app, repo, alpha, beta }
}

describe('a launch for a file in conflict', () => {
  it('shows the window the three sides git holds, the branches, and the walk', async () => {
    const repo = conflictedRepository()
    const app = await openApp()
    const launched = await app.launch(repo.pathOf('alpha.txt'))
    expect(launched).toEqual({
      kind: 'shown',
      shown: {
        name: 'merge',
        fileName: 'alpha.txt',
        content: textAt(repo.pathOf('alpha.txt')),
        ours: OURS('alpha.txt'),
        theirs: THEIRS('alpha.txt'),
        base: 'top\nbase\nbottom\n',
        oursName: 'main',
        theirsName: 'feature',
        conflicts: [OPEN_ROW('alpha.txt'), OPEN_ROW('beta.txt')],
        at: 0,
        position: 1,
        total: 2
      }
    })
    expect(JSON.stringify(launched)).not.toContain(repo.dir)
    expect(takenVerdict(repo.pathOf('alpha.txt'))).toBeNull()
  })

  it('places the second file second, whatever was launched before', async () => {
    const repo = conflictedRepository()
    const app = await openApp()
    const launched = await app.launch(repo.pathOf('beta.txt'))
    expect(launched).toMatchObject({ kind: 'shown', shown: { at: 1, position: 2, total: 2 } })
  })

  it('names a file in a folder by its name, and lists the folder beside it', async () => {
    const repo = conflictedRepository(['src/deep/a.txt'])
    const app = await openApp()
    const launched = await app.launch(repo.pathOf('src/deep/a.txt'))
    expect(launched).toMatchObject({
      kind: 'shown',
      shown: { fileName: 'a.txt', conflicts: [OPEN_ROW('a.txt', 'src/deep')] }
    })
  })

  it('lists a name git would quote as it is spelled', async () => {
    const repo = conflictedRepository(['grüße.txt'])
    const app = await openApp()
    await app.launch(repo.pathOf('grüße.txt'))
    expect(await app.rows()).toEqual([OPEN_ROW('grüße.txt')])
  })

  it('has no ancestor to show for a file both sides added', async () => {
    const repo = conflictedRepository(['alpha.txt'])
    repo.git('merge', '--abort')
    repo.git('checkout', '-q', 'feature')
    repo.put('new.txt', 'theirs new\n')
    repo.git('add', '.')
    repo.git('commit', '-qm', 'theirs adds')
    repo.git('checkout', '-q', 'main')
    repo.put('new.txt', 'ours new\n')
    repo.git('add', '.')
    repo.git('commit', '-qm', 'ours adds')
    expect(() => repo.git('merge', 'feature')).toThrow()
    const app = await openApp()
    const launched = await app.launch(repo.pathOf('new.txt'))
    expect(launched).toMatchObject({
      kind: 'shown',
      shown: { ours: 'ours new\n', theirs: 'theirs new\n', base: null }
    })
  })

  it('claims no branch when git cannot name one', async () => {
    const repo = conflictedRepository(['alpha.txt'])
    repo.git('merge', '--abort')
    expect(() => repo.git('cherry-pick', 'feature')).toThrow()
    const app = await openApp()
    const launched = await app.launch(repo.pathOf('alpha.txt'))
    expect(launched).toMatchObject({ kind: 'shown', shown: { oursName: 'main', theirsName: '' } })
  })
})

describe('a launch main refuses in the terminal', () => {
  it.each([
    ['cannot be read', null, 'cliErrors.merge-unreadable'],
    ['is binary', Uint8Array.from([0x3c, 0x00, 0x3c]), 'cliErrors.merge-binary'],
    ['holds no conflict', 'nothing to decide\n', 'cliErrors.merge-no-conflicts']
  ])('when the file %s', async (...[, body, key]) => {
    const folder = temporaryFolder()
    const merged = join(folder, 'file.txt')
    if (body !== null) writeFileSync(merged, body)
    const app = await openApp()
    expect(await app.launch(merged)).toEqual({ kind: 'refused', key })
    expect(await app.save('anything')).toEqual({ isDone: false, reason: 'no-merge' })
    expect(takenVerdict(merged)).toBeNull()
  })
})

describe('a launch outside any repository', () => {
  const marked = 'a\n<<<<<<< mine\nours\n=======\ntheirs\n>>>>>>> yours\nb\n'

  it('shows the file with no list and no sides: the markers are all there is', async () => {
    const merged = join(temporaryFolder(), 'loose.txt')
    writeFileSync(merged, marked)
    const app = await openApp()
    expect(await app.launch(merged)).toEqual({
      kind: 'shown',
      shown: { name: 'merge', fileName: 'loose.txt', content: marked, conflicts: [], at: -1 }
    })
    expect(await app.rows()).toEqual([])
  })

  it('is written by Save, and the launcher is told', async () => {
    const merged = join(temporaryFolder(), 'loose.txt')
    writeFileSync(merged, marked)
    const app = await openApp()
    await app.launch(merged)
    expect(await app.save('a\nours\nb\n')).toEqual({ isDone: true, path: merged })
    expect(textAt(merged)).toBe('a\nours\nb\n')
    expect(takenVerdict(merged)).toBe('written')
  })

  it('forgets the list of the run before it, and the row that run had open', async () => {
    const { app, beta } = await walking()
    expect(await app.open(1)).toMatchObject({ isDone: true })
    const merged = join(temporaryFolder(), 'loose.txt')
    writeFileSync(merged, marked)
    await app.launch(merged)
    expect(await app.rows()).toEqual([])
    expect(await app.save('typed for the loose file\n')).toEqual({ isDone: true, path: merged })
    expect(textAt(beta)).toContain('<<<<<<<')
  })
})

describe('saving the file a launch was given', () => {
  it('writes it, tells the launcher, and marks its row done', async () => {
    const { app, alpha, beta } = await walking()
    expect(await app.save('resolved alpha\n')).toEqual({ isDone: true, path: alpha })
    expect(textAt(alpha)).toBe('resolved alpha\n')
    expect(takenVerdict(alpha)).toBe('written')
    expect(await app.rows()).toEqual([DONE_ROW('alpha.txt'), OPEN_ROW('beta.txt')])
    expect(textAt(beta)).toContain('<<<<<<<')
  })

  it('writes once: the launch is spent', async () => {
    const { app, alpha } = await walking()
    await app.save('resolved\n')
    expect(await app.save('again\n')).toEqual({ isDone: false, reason: 'no-merge' })
    expect(textAt(alpha)).toBe('resolved\n')
  })

  it.each([[undefined], [null], [7], [{ text: 'x' }], [['x']]])(
    'writes nothing for %j, and keeps the launch armed',
    async (text) => {
      const { app, alpha } = await walking()
      const before = textAt(alpha)
      expect(await app.save(text)).toEqual({ isDone: false, reason: 'not-text' })
      expect(textAt(alpha)).toBe(before)
      expect(takenVerdict(alpha)).toBeNull()
      expect(await app.save('now text\n')).toMatchObject({ isDone: true })
    }
  )

  it('writes an empty file when that is the resolution', async () => {
    const { app, alpha } = await walking()
    expect(await app.save('')).toMatchObject({ isDone: true })
    expect(textAt(alpha)).toBe('')
  })

  it('says why when the file cannot be written, and stays armed', async () => {
    const { app, repo, alpha } = await walking()
    repo.git('merge', '--abort')
    repo.git('rm', '-q', 'alpha.txt')
    repo.put('alpha.txt/inside', 'now a folder')
    const told = await app.save('text\n')
    expect(told.isDone).toBe(false)
    expect(String(told['reason'])).toMatch(/EISDIR|EPERM|EACCES/)
    expect(takenVerdict(alpha)).toBeNull()
  })

  it('answers the next launch for it at once: it is already decided', async () => {
    const { app, alpha } = await walking()
    await app.save('resolved alpha\n')
    takenVerdict(alpha)
    expect(await app.launch(alpha)).toEqual({ kind: 'released' })
    expect(takenVerdict(alpha)).toBe('written')
    expect(textAt(alpha)).toBe('resolved alpha\n')
  })
})

describe('declining', () => {
  it('tells the launcher the file was refused, and ends the walk', async () => {
    const { app, alpha } = await walking()
    const before = textAt(alpha)
    expect(await app.cancel()).toEqual({ isDone: true })
    expect(takenVerdict(alpha)).toBe('cancelled')
    expect(textAt(alpha)).toBe(before)
    expect(await app.rows()).toEqual([])
    expect(await app.save('late\n')).toEqual({ isDone: false, reason: 'no-merge' })
  })

  it('is nothing done when no merge is under way', async () => {
    const app = await openApp()
    expect(await app.cancel()).toEqual({ isDone: false })
  })

  it("backs out of a row opened out of order without refusing the launch's file", async () => {
    const { app, alpha, beta } = await walking()
    await app.open(1)
    expect(await app.cancel()).toEqual({ isDone: true })
    expect(takenVerdict(alpha)).toBeNull()
    expect(await app.rows()).toHaveLength(2)
    expect(await app.save('resolved alpha\n')).toEqual({ isDone: true, path: alpha })
    expect(textAt(beta)).toContain('<<<<<<<')
  })
})

describe('answering a whole file from one side', () => {
  it('writes theirs to a row out of order, and leaves the launch waiting', async () => {
    const { app, alpha, beta } = await walking()
    expect(await app.take(1, 'theirs')).toEqual({ isDone: true, wasCurrent: false })
    expect(textAt(beta)).toBe(THEIRS('beta.txt'))
    expect(await app.rows()).toEqual([OPEN_ROW('alpha.txt'), DONE_ROW('beta.txt')])
    expect(takenVerdict(alpha)).toBeNull()
    expect(takenVerdict(beta)).toBeNull()
    expect(await app.save('resolved alpha\n')).toMatchObject({ isDone: true })
  })

  it("releases git's later launch for a row answered out of order", async () => {
    const { app, alpha, beta } = await walking()
    await app.take(1, 'ours')
    await app.save('resolved alpha\n')
    takenVerdict(alpha)
    expect(await app.launch(beta)).toEqual({ kind: 'released' })
    expect(takenVerdict(beta)).toBe('written')
    expect(textAt(beta)).toBe(OURS('beta.txt'))
  })

  it("spends the launch when the row is the launch's own file", async () => {
    const { app, alpha } = await walking()
    expect(await app.take(0, 'ours')).toEqual({ isDone: true, wasCurrent: true })
    expect(textAt(alpha)).toBe(OURS('alpha.txt'))
    expect(takenVerdict(alpha)).toBe('written')
    expect(await app.save('late\n')).toEqual({ isDone: false, reason: 'no-merge' })
  })

  it.each([['ours'], ['mine'], [undefined], [3]])('takes ours for the side %j', async (side) => {
    const { app, beta } = await walking()
    await app.take(1, side)
    expect(textAt(beta)).toBe(OURS('beta.txt'))
  })

  it.each([[2], [-1], ['1'], [null], [0.5]])('answers nothing for the row %j', async (index) => {
    const { app, alpha, beta } = await walking()
    expect(await app.take(index, 'theirs')).toEqual({
      isDone: false,
      reason: 'gone',
      wasCurrent: false
    })
    expect([textAt(alpha), textAt(beta)].every((text) => text.includes('<<<<<<<'))).toBe(true)
  })

  it('answers nothing for a row git no longer calls unmerged', async () => {
    const { app, repo, beta } = await walking()
    repo.put('beta.txt', 'resolved outside the app\n')
    repo.git('add', 'beta.txt')
    expect(await app.take(1, 'theirs')).toMatchObject({ isDone: false, reason: 'gone' })
    expect(textAt(beta)).toBe('resolved outside the app\n')
  })

  it('writes a binary side as the bytes it is', async () => {
    const ours = Uint8Array.from([0xff, 0x00, 0xfe, 0x41])
    const theirs = Uint8Array.from([0xff, 0x00, 0xfe, 0x42])
    const repo = conflictedRepository(['alpha.txt', 'blob.bin'], {
      ancestor: { 'blob.bin': Uint8Array.from([0xff, 0x00, 0xfe]) },
      ours: { 'blob.bin': ours },
      theirs: { 'blob.bin': theirs }
    })
    const app = await openApp()
    await app.launch(repo.pathOf('alpha.txt'))
    expect(await app.rows()).toEqual([
      OPEN_ROW('alpha.txt'),
      { name: 'blob.bin', dir: '', tally: 0, state: 'blocked' }
    ])
    expect(await app.take(1, 'theirs')).toMatchObject({ isDone: true })
    expect(readFileSync(repo.pathOf('blob.bin'))).toEqual(Buffer.from(theirs))
  })

  it('answers nothing when no walk is under way', async () => {
    const app = await openApp()
    expect(await app.take(0, 'ours')).toMatchObject({ isDone: false, reason: 'gone' })
  })
})

describe('opening another row', () => {
  it("shows that file's three sides and where it sits", async () => {
    const { app, repo, beta } = await walking()
    const opened = await app.open(1)
    expect(opened).toEqual({
      isDone: true,
      fileName: 'beta.txt',
      content: textAt(beta),
      position: 2,
      total: 2,
      ours: OURS('beta.txt'),
      theirs: THEIRS('beta.txt'),
      base: 'top\nbase\nbottom\n',
      oursName: 'main',
      theirsName: 'feature'
    })
    expect(JSON.stringify(opened)).not.toContain(repo.dir)
  })

  it('makes Save write that row, and leaves the launch waiting on its own file', async () => {
    const { app, alpha, beta } = await walking()
    await app.open(1)
    expect(await app.save('resolved beta\n')).toEqual({ isDone: true })
    expect(textAt(beta)).toBe('resolved beta\n')
    expect(textAt(alpha)).toContain('<<<<<<<')
    expect(takenVerdict(alpha)).toBeNull()
    expect(takenVerdict(beta)).toBeNull()
    expect(await app.rows()).toEqual([OPEN_ROW('alpha.txt'), DONE_ROW('beta.txt')])
    expect(await app.save('resolved alpha\n')).toEqual({ isDone: true, path: alpha })
    expect(takenVerdict(alpha)).toBe('written')
  })

  it("goes through the launch's own fence when the row is the launch's file", async () => {
    const { app, alpha } = await walking()
    expect(await app.open(0)).toMatchObject({ isDone: true, fileName: 'alpha.txt', position: 1 })
    expect(await app.save('resolved alpha\n')).toEqual({ isDone: true, path: alpha })
    expect(takenVerdict(alpha)).toBe('written')
  })

  it('writes nothing to a row git stopped calling unmerged while it was open', async () => {
    const { app, repo, beta } = await walking()
    await app.open(1)
    repo.put('beta.txt', 'resolved outside the app\n')
    repo.git('add', 'beta.txt')
    expect(await app.save('typed in the app\n')).toEqual({ isDone: false, reason: 'gone' })
    expect(textAt(beta)).toBe('resolved outside the app\n')
  })

  it.each([[5], [-1], ['1'], [null]])('opens nothing for the row %j', async (index) => {
    const { app } = await walking()
    expect(await app.open(index)).toEqual({ isDone: false, reason: 'blocked' })
  })

  it('opens nothing that is not text', async () => {
    const repo = conflictedRepository(['alpha.txt', 'blob.bin'], {
      ours: { 'blob.bin': Uint8Array.from([0xff, 0x00, 0x41]) },
      theirs: { 'blob.bin': Uint8Array.from([0xff, 0x00, 0x42]) }
    })
    const app = await openApp()
    await app.launch(repo.pathOf('alpha.txt'))
    expect(await app.open(1)).toEqual({ isDone: false, reason: 'blocked' })
    expect(await app.save('for alpha\n')).toEqual({ isDone: true, path: repo.pathOf('alpha.txt') })
  })
})

describe('the walk, between launches', () => {
  it('remembers what was answered when git launches the next file', async () => {
    const { app, alpha, beta } = await walking()
    await app.save('resolved alpha\n')
    takenVerdict(alpha)
    const next = await app.launch(beta)
    expect(next).toMatchObject({
      kind: 'shown',
      shown: { conflicts: [DONE_ROW('alpha.txt'), OPEN_ROW('beta.txt')], at: 1, position: 2 }
    })
  })

  it('drops a file answered outside the app between two launches', async () => {
    const { app, repo, alpha, beta } = await walking()
    await app.cancel()
    takenVerdict(alpha)
    repo.put('alpha.txt', 'resolved by hand\n')
    repo.git('add', 'alpha.txt')
    const next = await app.launch(beta)
    expect(next).toMatchObject({
      kind: 'shown',
      shown: { conflicts: [OPEN_ROW('beta.txt')], at: 0, position: 1, total: 1 }
    })
  })

  it('starts a list of its own for another repository', async () => {
    const { app, alpha } = await walking()
    await app.save('resolved alpha\n')
    const other = conflictedRepository(['gamma.txt'])
    const launched = await app.launch(other.pathOf('gamma.txt'))
    expect(launched).toMatchObject({ kind: 'shown', shown: { conflicts: [OPEN_ROW('gamma.txt')] } })
    expect(textAt(alpha)).toBe('resolved alpha\n')
  })

  it('is forgotten when the window says the walk is over', async () => {
    const { app } = await walking()
    await app.endWalk()
    expect(await app.rows()).toEqual([])
    expect(await app.take(1, 'theirs')).toMatchObject({ isDone: false, reason: 'gone' })
    expect(await app.open(1)).toEqual({ isDone: false, reason: 'blocked' })
  })

  it('has no rows before any launch', async () => {
    expect(await (await openApp()).rows()).toEqual([])
  })
})
