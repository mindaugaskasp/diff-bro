import { afterEach, describe, expect, it } from 'vitest'
import {
  HARDENING,
  REVISION_ERROR_KEYS,
  fileAt,
  gitEnvironment,
  isRevisionSide,
  isSafeRevision,
  nulPaths,
  ranGit,
  ranGitBytes,
  revisionArgument,
  vectors
} from './gitSubject'
import { conflictedRepository, newRepository, removeFolders, temporaryFolder } from './repositories'

afterEach(removeFolders)

const UNSAFE = { refusal: 'unsafe-revision' }

describe('what every git invocation carries', () => {
  it('launches no pager, hook, monitor, editor or external protocol', () => {
    expect(HARDENING).toEqual([
      '--no-pager',
      '-c',
      'core.hooksPath=',
      '-c',
      'core.fsmonitor=',
      '-c',
      'core.editor=true',
      '-c',
      'protocol.ext.allow=never'
    ])
    expect(Object.isFrozen(HARDENING)).toBe(true)
  })

  it('opens every vector with it', () => {
    const made = [
      vectors.repositoryRoot(),
      vectors.listUnmerged(),
      vectors.pathInRepository('/repo/a.txt'),
      vectors.resolveRevision('HEAD'),
      vectors.stageOf(2, 'a.txt'),
      vectors.branchName('HEAD'),
      vectors.blobOf('HEAD', 'a.txt')
    ]
    for (const vector of made) {
      expect(Array.isArray(vector) && vector.slice(0, HARDENING.length)).toEqual([...HARDENING])
    }
  })

  it('drops every inherited GIT_ variable, and forbids system config and prompts', () => {
    const inherited = {
      PATH: '/bin',
      HOME: '/home/t',
      GIT_DIR: '/elsewhere',
      GIT_INDEX_FILE: '/x',
      GIT_ALTERNATE_OBJECT_DIRECTORIES: '/y',
      GIT_TERMINAL_PROMPT: '1',
      GITHUB_TOKEN: 'kept: not a git variable',
      EMPTY: undefined
    }
    expect(gitEnvironment(inherited)).toEqual({
      PATH: '/bin',
      HOME: '/home/t',
      GITHUB_TOKEN: 'kept: not a git variable',
      EMPTY: undefined,
      GIT_CONFIG_NOSYSTEM: '1',
      GIT_TERMINAL_PROMPT: '0'
    })
  })

  it('reads the environment the app runs in when it is given none', () => {
    expect(gitEnvironment()).toMatchObject({ GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0' })
    expect(Object.keys(gitEnvironment()).filter((name) => name.startsWith('GIT_'))).toHaveLength(2)
  })
})

describe('a revision main lets through', () => {
  it.each([
    ['HEAD'],
    ['HEAD~1'],
    ['main'],
    ['feature/login'],
    ['v1.2.3'],
    ['a1b2c3d'],
    ['HEAD^'],
    ['main@{1}'],
    ['x'],
    ['a'.repeat(255)]
  ])('takes %s', (revision) => {
    expect(isSafeRevision(revision)).toBe(true)
  })

  it.each([
    [''],
    ['-x'],
    ['--upload-pack=x'],
    ['.hidden'],
    ['/abs'],
    ['a b'],
    ['a;b'],
    ['a$b'],
    ['a:b'],
    ['a\nb'],
    ['a'.repeat(256)],
    [null],
    [undefined],
    [7],
    [['HEAD']]
  ])('refuses %j', (revision) => {
    expect(isSafeRevision(revision)).toBe(false)
  })
})

describe('the vectors main may run', () => {
  it('asks where the repository begins', () => {
    expect(vectors.repositoryRoot().slice(HARDENING.length)).toEqual([
      'rev-parse',
      '--show-toplevel'
    ])
  })

  it('resolves a revision to its commit, after the end of options', () => {
    expect(vectors.resolveRevision('HEAD~1')).toEqual([
      ...HARDENING,
      'rev-parse',
      '--verify',
      '--end-of-options',
      'HEAD~1^{commit}'
    ])
    expect(vectors.resolveRevision('--exec=x')).toEqual(UNSAFE)
  })

  it('lists what is unmerged, NUL-terminated so a name is never quoted', () => {
    expect(vectors.listUnmerged().slice(HARDENING.length)).toEqual([
      'diff',
      '--name-only',
      '--diff-filter=U',
      '--no-color',
      '-z'
    ])
  })

  it("asks git to spell a file's place in its repository, after --", () => {
    expect(vectors.pathInRepository('/repo/-odd.txt').slice(HARDENING.length)).toEqual([
      'ls-files',
      '--full-name',
      '-z',
      '--error-unmatch',
      '--',
      '/repo/-odd.txt'
    ])
  })

  it.each([
    [1, 'src/a.txt', ':1:src/a.txt'],
    [2, 'a.txt', ':2:a.txt'],
    [3, 'src\\win\\a.txt', ':3:src/win/a.txt']
  ])('reads stage %i of %s from the index', (stage, path, named) => {
    expect(vectors.stageOf(stage, path)).toEqual([...HARDENING, 'show', '--end-of-options', named])
  })

  it.each([[0], [4], ['2'], [null], [2.5]])('reads no stage %j', (stage) => {
    expect(vectors.stageOf(stage, 'a.txt')).toEqual({ refusal: 'unsafe-stage' })
  })

  it.each([[''], ['/etc/passwd'], ['-x'], ['../out'], ['a/../../out'], ['a\\..\\b'], [null]])(
    'reads no path %j',
    (path) => {
      expect(vectors.stageOf(2, path)).toEqual({ refusal: 'unsafe-path' })
      expect(vectors.blobOf('HEAD', path)).toEqual({ refusal: 'unsafe-path' })
    }
  )

  it('reads a file as it stood at a revision', () => {
    expect(vectors.blobOf('HEAD~2', 'src/a.txt')).toEqual([
      ...HARDENING,
      'show',
      '--end-of-options',
      'HEAD~2:src/a.txt'
    ])
    expect(vectors.blobOf('-x', 'a.txt')).toEqual(UNSAFE)
  })

  it('names the branch of the two refs a merge puts on disk, and of no other', () => {
    for (const ref of ['HEAD', 'MERGE_HEAD']) {
      expect(vectors.branchName(ref)).toEqual([
        ...HARDENING,
        'name-rev',
        '--name-only',
        '--refs=refs/heads/*',
        '--no-undefined',
        '--end-of-options',
        ref
      ])
    }
    for (const ref of ['main', 'ORIG_HEAD', '', null]) {
      expect(vectors.branchName(ref)).toEqual({ refusal: 'unsafe-ref' })
    }
  })

  it.each([
    ['a.txt\0dir/b.txt\0', ['a.txt', 'dir/b.txt']],
    ['one\0', ['one']],
    ['', []],
    [null, []],
    [undefined, []],
    ['spaced name.txt\0', ['spaced name.txt']]
  ])('splits the output %j into %j', (stdout, paths) => {
    expect(nulPaths(stdout)).toEqual(paths)
  })
})

describe('a revision and a path, as one argument', () => {
  it.each([
    ['HEAD~1:src/a.js', { revision: 'HEAD~1', relPath: 'src/a.js' }],
    ['main:README.md', { revision: 'main', relPath: 'README.md' }],
    ['v1:a:b.txt', { revision: 'v1', relPath: 'a:b.txt' }]
  ])('reads %s', (argument, split) => {
    expect(revisionArgument(argument)).toEqual(split)
  })

  it.each([
    ['src/a.js'],
    ['C:/x/a.js'],
    ['c:\\x\\a.js'],
    [':a.js'],
    ['HEAD:'],
    ['-x:a.js'],
    ['a b:c'],
    [''],
    [null],
    [7]
  ])('leaves %j as an ordinary path', (argument) => {
    expect(revisionArgument(argument)).toBeNull()
  })

  it.each([
    [{ revision: 'HEAD', relPath: 'a' }, true],
    [{ revision: '' }, false],
    [{ path: '/a' }, false],
    ['HEAD:a', false],
    [null, false],
    [undefined, false]
  ])('says whether %j is still to be read out of a repository', (side, isExpected) => {
    expect(isRevisionSide(side)).toBe(isExpected)
  })

  it('names a catalogue key for each way the read can fail', () => {
    expect(REVISION_ERROR_KEYS).toEqual({
      'not-a-repo': 'cliErrors.not-a-repo',
      'no-such-revision': 'cliErrors.no-such-revision',
      'not-in-revision': 'cliErrors.not-in-revision'
    })
  })
})

// Two commits of one file.
function history(): ReturnType<typeof newRepository> {
  const repo = newRepository()
  repo.put('src/a.txt', 'first\n')
  repo.git('add', '.')
  repo.git('commit', '-qm', 'one')
  repo.put('src/a.txt', 'second\n')
  repo.git('commit', '-qam', 'two')
  return repo
}

describe('a file read out of a revision', () => {
  it('is handed over loaded, named for the revision it came from', async () => {
    const repo = history()
    expect(await fileAt({ revision: 'HEAD~1', relPath: 'src/a.txt' }, repo.dir)).toEqual({
      file: { path: null, name: 'a.txt @ HEAD~1', content: 'first\n' }
    })
    expect(await fileAt({ revision: 'HEAD', relPath: 'src/a.txt' }, repo.dir)).toMatchObject({
      file: { content: 'second\n' }
    })
  })

  it('is read from the repository root, whatever folder inside it was asked from', async () => {
    const repo = history()
    const side = { revision: 'main', relPath: 'src/a.txt' }
    expect(await fileAt(side, repo.pathOf('src'))).toMatchObject({ file: { content: 'second\n' } })
  })

  it('says a folder is in no repository', async () => {
    const side = { revision: 'HEAD', relPath: 'a.txt' }
    expect(await fileAt(side, temporaryFolder())).toEqual({ refusal: 'not-a-repo' })
  })

  it('says a revision does not exist, and that a file is not in one', async () => {
    const repo = history()
    expect(await fileAt({ revision: 'nope', relPath: 'src/a.txt' }, repo.dir)).toEqual({
      refusal: 'no-such-revision'
    })
    expect(await fileAt({ revision: 'HEAD', relPath: 'gone.txt' }, repo.dir)).toEqual({
      refusal: 'not-in-revision'
    })
  })
})

describe('one git invocation', () => {
  it('answers what git printed, and never rejects', async () => {
    const repo = conflictedRepository(['alpha.txt'])
    const listed = await ranGit(vectors.listUnmerged(), repo.dir)
    expect(listed).toEqual({ isDone: true, output: 'alpha.txt\0', complaint: '' })
    const failed = await ranGit(vectors.repositoryRoot(), temporaryFolder())
    expect(failed).toMatchObject({ isDone: false, output: '' })
    expect(failed.complaint).toMatch(/not a git repository/i)
  })

  it('ignores a GIT_DIR it was launched with', async () => {
    const repo = conflictedRepository(['alpha.txt'])
    process.env['GIT_DIR'] = '/nowhere/at/all'
    try {
      expect((await ranGit(vectors.repositoryRoot(), repo.dir)).isDone).toBe(true)
    } finally {
      delete process.env['GIT_DIR']
    }
  })

  it('hands a stage back as the bytes it holds, where text would replace them', async () => {
    const ours = Uint8Array.from([0xff, 0xfe, 0x00, 0x41])
    const theirs = Uint8Array.from([0xff, 0xfe, 0x00, 0x42])
    const repo = conflictedRepository(['blob.bin'], {
      ours: { 'blob.bin': ours },
      theirs: { 'blob.bin': theirs }
    })
    const stage = vectors.stageOf(2, 'blob.bin')
    if (!Array.isArray(stage)) throw new Error('no vector')
    expect(await ranGitBytes(stage, repo.dir)).toEqual({ isDone: true, bytes: Buffer.from(ours) })
    expect((await ranGit(stage, repo.dir)).output).not.toBe(Buffer.from(ours).toString('latin1'))
    expect(await ranGitBytes(stage, temporaryFolder())).toEqual({
      isDone: false,
      bytes: Buffer.alloc(0)
    })
  })
})
