import { execFileSync, spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
  symlinkSync,
  utimesSync,
  writeFileSync
} from 'node:fs'
import { dirname, join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { removeFolders, temporaryFolder } from './repositories'
import {
  type Git,
  type GitAnswer,
  MARK,
  LEFTOVER_PREFIX,
  LEFTOVER_TTL_MS,
  TOOL_NAME,
  diffLauncher,
  diffLauncherPath,
  mergeLauncher,
  mergeLauncherPath,
  realGit,
  register,
  registerVectors,
  status,
  sweep,
  unregister,
  unregisterVectors
} from './toolSubject'

afterEach(removeFolders)

const isUnix = process.platform !== 'win32'

interface FakeGit {
  readonly git: Git
  // What git's global config holds now.
  readonly settings: () => Record<string, string>
  readonly asked: string[][]
}

const done = (stdout = ''): GitAnswer => ({ ok: true, stdout })
const FAILED: GitAnswer = { ok: false, stdout: '' }

type Kept = Map<string, string>

const EDITS = new Map<string, (kept: Kept, key: string) => void>([
  ['--unset', (kept, key): void => void kept.delete(key)],
  [
    '--remove-section',
    (kept, key): void => {
      for (const name of [...kept.keys()].filter((held) => held.startsWith(`${key}.`))) {
        kept.delete(name)
      }
    }
  ]
])

// How `git config --global` answers a vector over a config held as a map.
function configAnswer(kept: Kept, vector: string[]): GitAnswer {
  const [flag, key] = [vector[2] ?? '', vector[3] ?? '']
  if (flag === '--get') return kept.has(key) ? done(kept.get(key)) : FAILED
  const edit = EDITS.get(flag)
  if (edit) edit(kept, key)
  else kept.set(flag, key)
  return done()
}

// A git whose global config is a map, and which records what it was asked.
function fakeGit(
  initial: Record<string, string> = {},
  behaviour: { isAvailable?: boolean; refuses?: string } = {}
): FakeGit {
  const kept = new Map(Object.entries(initial))
  const asked: string[][] = []
  const git: Git = (vector) => {
    asked.push(vector)
    if (vector[0] === '--version') {
      return Promise.resolve(behaviour.isAvailable === false ? FAILED : done('git version 2'))
    }
    const isRefused = behaviour.refuses !== undefined && vector.includes(behaviour.refuses)
    return Promise.resolve(isRefused ? FAILED : configAnswer(kept, vector))
  }
  return { git, settings: () => Object.fromEntries(kept), asked }
}

const unix = (home: string): { home: string; platform: string } => ({ home, platform: 'linux' })

describe('where the launchers live', () => {
  it('sits beside the shim on unix, the merge one beside the diff one', () => {
    const machine = { home: '/home/ana', platform: 'linux' }
    expect(diffLauncherPath(machine)).toBe('/home/ana/.local/bin/diffbro-git')
    expect(mergeLauncherPath(machine)).toBe('/home/ana/.local/bin/diffbro-git-merge')
    expect(diffLauncherPath({ home: '/Users/ana', platform: 'darwin' })).toBe(
      '/Users/ana/.local/bin/diffbro-git'
    )
  })

  it('goes under the local app data folder on Windows, with its own separators', () => {
    const home = 'C:\\Users\\ana'
    expect(diffLauncherPath({ home, platform: 'win32', localFolder: 'D:\\Local' })).toBe(
      'D:\\Local\\DiffBro\\bin\\diffbro-git'
    )
    expect(diffLauncherPath({ home, platform: 'win32' })).toBe(
      'C:\\Users\\ana\\AppData\\Local\\DiffBro\\bin\\diffbro-git'
    )
  })

  it('takes the platform it runs on when it is told none', () => {
    const expected = isUnix ? '/h/.local/bin/diffbro-git' : 'x'
    if (isUnix) expect(diffLauncherPath({ home: '/h' })).toBe(expected)
  })
})

describe('the launcher git runs for a diff', () => {
  it("copies both sides out of git's own folder, named as the file is in the repository", () => {
    expect(diffLauncher('/opt/Diff Bro/diffbro')).toBe(`#!/bin/sh
${MARK}
name=\${3##*/}
[ -n "$name" ] || name=file
dir=$(mktemp -d "\${TMPDIR:-/tmp}/${LEFTOVER_PREFIX}XXXXXX") || exit 1
mkdir -p "$dir/before" "$dir/after" || exit 1
cp -- "$1" "$dir/before/$name" 2>/dev/null
cp -- "$2" "$dir/after/$name" 2>/dev/null
exec '/opt/Diff Bro/diffbro' difftool "$dir/before/$name" "$dir/after/$name"
`)
  })

  it('passes the entry script in development, and quotes a quote', () => {
    expect(diffLauncher("/o'k/electron", '/repo/out/main.js')).toContain(
      `exec '/o'\\''k/electron' '/repo/out/main.js' difftool `
    )
  })

  it("is marked as this app's own", () => {
    expect(MARK).toBe('# diff-bro git tool')
    expect(LEFTOVER_PREFIX).toBe('diffbro-git-')
    expect(TOOL_NAME).toBe('diffbro')
  })
})

describe('the launcher git runs for a merge', () => {
  it("waits for the app's verdict, and succeeds only on a write", () => {
    expect(mergeLauncher('/opt/diffbro')).toBe(`#!/bin/sh
${MARK}
done_file="$3.diffbro-merge-done"
rm -f "$done_file"
'/opt/diffbro' mergetool "$1" "$2" "$3" || exit 1
# Wait for the reader. Exiting here would tell git the merge was resolved before
# anyone had looked at it. The bound is what stops a closed window hanging the
# terminal for ever.
waited=0
while [ ! -f "$done_file" ] && [ "$waited" -lt 7200 ]; do
  sleep 1
  waited=$((waited + 1))
done
if [ ! -f "$done_file" ]; then exit 1; fi
verdict=$(cat "$done_file" 2>/dev/null)
rm -f "$done_file"
[ "$verdict" = "written" ] || exit 1
exit 0
`)
  })

  it('passes the entry script in development', () => {
    expect(mergeLauncher('/e', '/repo/main.js')).toContain(`'/e' '/repo/main.js' mergetool "$1"`)
  })

  it.runIf(isUnix).each([
    ['written', 0],
    ['cancelled', 1],
    ['', 1]
  ])('exits %j as %i once the verdict is in', (verdict, code) => {
    const folder = temporaryFolder()
    const app = join(folder, 'app.sh')
    const merged = join(folder, 'm.txt')
    // The app stands in: it leaves the verdict the way main does.
    writeFileSync(app, `#!/bin/sh\nprintf '%s' '${verdict}' > "$4.diffbro-merge-done"\n`, {
      mode: 0o755
    })
    const script = join(folder, 'launcher.sh')
    writeFileSync(script, mergeLauncher(app), { mode: 0o755 })
    expect(spawnSync(script, ['l', 'r', merged]).status).toBe(code)
    expect(existsSync(`${merged}.diffbro-merge-done`)).toBe(false)
  })

  it.runIf(isUnix)('fails at once when the app cannot be launched', () => {
    const folder = temporaryFolder()
    const script = join(folder, 'launcher.sh')
    writeFileSync(script, mergeLauncher(join(folder, 'missing')), { mode: 0o755 })
    expect(() => execFileSync(script, ['l', 'r', join(folder, 'm')], { stdio: 'ignore' })).toThrow()
  })
})

describe('the registration, as git config vectors', () => {
  it('defines both tools, trusts the merge exit code and makes them the default', () => {
    expect(registerVectors('/b/diffbro-git', '/b/diffbro-git-merge')).toEqual([
      [
        'config',
        '--global',
        'difftool.diffbro.cmd',
        '"/b/diffbro-git" "$LOCAL" "$REMOTE" "$MERGED"'
      ],
      [
        'config',
        '--global',
        'mergetool.diffbro.cmd',
        '"/b/diffbro-git-merge" "$LOCAL" "$REMOTE" "$MERGED"'
      ],
      ['config', '--global', 'mergetool.diffbro.trustExitCode', 'true'],
      ['config', '--global', 'diff.tool', 'diffbro'],
      ['config', '--global', 'merge.tool', 'diffbro']
    ])
  })

  it('uses the one script for both when it is given one', () => {
    const [, merge] = registerVectors('/b/one')
    expect(merge?.[3]).toBe('"/b/one" "$LOCAL" "$REMOTE" "$MERGED"')
  })

  it('removes both tool sections, and a default only while it still names this app', () => {
    const sections = [
      ['config', '--global', '--remove-section', 'difftool.diffbro'],
      ['config', '--global', '--remove-section', 'mergetool.diffbro']
    ]
    expect(unregisterVectors()).toEqual(sections)
    expect(unregisterVectors({ diffTool: 'meld', mergeTool: 'kdiff3' })).toEqual(sections)
    expect(unregisterVectors({ diffTool: 'diffbro', mergeTool: 'meld' })).toEqual([
      ...sections,
      ['config', '--global', '--unset', 'diff.tool']
    ])
    expect(unregisterVectors({ diffTool: 'diffbro', mergeTool: 'diffbro' })).toEqual([
      ...sections,
      ['config', '--global', '--unset', 'diff.tool'],
      ['config', '--global', '--unset', 'merge.tool']
    ])
  })
})

describe('registering with git', () => {
  it('writes both launchers, executable, and configures git', async () => {
    const home = temporaryFolder()
    const { git, settings } = fakeGit()
    const machine = unix(home)
    expect(await register({ ...machine, executable: '/opt/diffbro' }, git)).toEqual({
      isDone: true
    })
    const [target, mergeTarget] = [diffLauncherPath(machine), mergeLauncherPath(machine)]
    expect(readFileSync(target, 'utf8')).toBe(diffLauncher('/opt/diffbro'))
    expect(readFileSync(mergeTarget, 'utf8')).toBe(mergeLauncher('/opt/diffbro'))
    if (isUnix) {
      expect(statSync(target).mode % 0o1000).toBe(0o755)
      expect(statSync(mergeTarget).mode % 0o1000).toBe(0o755)
    }
    expect(settings()).toEqual({
      'difftool.diffbro.cmd': `"${target}" "$LOCAL" "$REMOTE" "$MERGED"`,
      'mergetool.diffbro.cmd': `"${mergeTarget}" "$LOCAL" "$REMOTE" "$MERGED"`,
      'mergetool.diffbro.trustExitCode': 'true',
      'diff.tool': 'diffbro',
      'merge.tool': 'diffbro'
    })
    expect(await status(machine, git)).toEqual({ isAvailable: true, isRegistered: true, target })
  })

  it('writes the entry script into both launchers in development', async () => {
    const machine = unix(temporaryFolder())
    await register({ ...machine, executable: '/e', entry: '/repo/main.js' }, fakeGit().git)
    expect(readFileSync(diffLauncherPath(machine), 'utf8')).toContain(`'/e' '/repo/main.js'`)
    expect(readFileSync(mergeLauncherPath(machine), 'utf8')).toContain(`'/e' '/repo/main.js'`)
  })

  it('registers again over its own launchers', async () => {
    const machine = unix(temporaryFolder())
    const { git } = fakeGit()
    await register({ ...machine, executable: '/old' }, git)
    expect(await register({ ...machine, executable: '/new' }, git)).toEqual({ isDone: true })
    expect(readFileSync(diffLauncherPath(machine), 'utf8')).toContain(`'/new'`)
  })

  it('writes nothing when git is not installed', async () => {
    const machine = unix(temporaryFolder())
    const { git } = fakeGit({}, { isAvailable: false })
    expect(await register({ ...machine, executable: '/opt/diffbro' }, git)).toEqual({
      isDone: false,
      reason: 'git is not on your PATH.'
    })
    expect(existsSync(diffLauncherPath(machine))).toBe(false)
  })

  it.each([['diff'], ['merge']])(
    "leaves someone else's file where the %s launcher would go",
    async (which) => {
      const machine = unix(temporaryFolder())
      const taken = which === 'diff' ? diffLauncherPath(machine) : mergeLauncherPath(machine)
      mkdirSync(dirname(taken), { recursive: true })
      writeFileSync(taken, '#!/bin/sh\necho theirs\n')
      const { git, settings } = fakeGit()
      expect(await register({ ...machine, executable: '/opt/diffbro' }, git)).toEqual({
        isDone: false,
        reason: 'A different diffbro-git exists there.'
      })
      expect(readFileSync(taken, 'utf8')).toBe('#!/bin/sh\necho theirs\n')
      expect(settings()).toEqual({})
    }
  )

  it('says why when a launcher cannot be written', async () => {
    const home = temporaryFolder()
    writeFileSync(join(home, '.local'), 'a file where a folder is needed')
    const told = await register({ ...unix(home), executable: '/opt/diffbro' }, fakeGit().git)
    expect(told.isDone).toBe(false)
    expect(told).not.toEqual({ isDone: false, reason: 'A different diffbro-git exists there.' })
  })

  it('stops at the first vector git refuses', async () => {
    const machine = unix(temporaryFolder())
    const { git, settings } = fakeGit({}, { refuses: 'mergetool.diffbro.trustExitCode' })
    expect(await register({ ...machine, executable: '/opt/diffbro' }, git)).toEqual({
      isDone: false,
      reason: 'git refused the configuration.'
    })
    expect(Object.keys(settings())).toEqual(['difftool.diffbro.cmd', 'mergetool.diffbro.cmd'])
  })
})

describe('whether git is registered', () => {
  it('is, only while git points at the launcher this app wrote', async () => {
    const machine = unix('/home/ana')
    const target = diffLauncherPath(machine)
    const ours = fakeGit({ 'difftool.diffbro.cmd': `"${target}" "$LOCAL"` })
    expect(await status(machine, ours.git)).toEqual({
      isAvailable: true,
      isRegistered: true,
      target
    })
    const other = fakeGit({ 'difftool.diffbro.cmd': '"/usr/bin/meld" "$LOCAL"' })
    expect((await status(machine, other.git)).isRegistered).toBe(false)
    expect((await status(machine, fakeGit().git)).isRegistered).toBe(false)
  })

  it('says git is missing, and so not registered', async () => {
    const machine = unix('/home/ana')
    const target = diffLauncherPath(machine)
    const missing = fakeGit({ 'difftool.diffbro.cmd': `"${target}"` }, { isAvailable: false })
    expect(await status(machine, missing.git)).toEqual({
      isAvailable: false,
      isRegistered: false,
      target
    })
  })
})

describe('unregistering from git', () => {
  it('removes both launchers and the configuration', async () => {
    const machine = unix(temporaryFolder())
    const { git, settings } = fakeGit()
    await register({ ...machine, executable: '/opt/diffbro' }, git)
    expect(await unregister(machine, git)).toEqual({ isDone: true })
    expect(settings()).toEqual({})
    expect(existsSync(diffLauncherPath(machine))).toBe(false)
    expect(existsSync(mergeLauncherPath(machine))).toBe(false)
  })

  it('keeps a default that names another tool', async () => {
    const machine = unix(temporaryFolder())
    const { git, settings } = fakeGit({ 'diff.tool': 'meld', 'merge.tool': 'diffbro' })
    await unregister(machine, git)
    expect(settings()).toEqual({ 'diff.tool': 'meld' })
  })

  it("keeps someone else's file of the same name", async () => {
    const machine = unix(temporaryFolder())
    const taken = diffLauncherPath(machine)
    mkdirSync(dirname(taken), { recursive: true })
    writeFileSync(taken, 'theirs')
    expect(await unregister(machine, fakeGit().git)).toEqual({ isDone: true })
    expect(readFileSync(taken, 'utf8')).toBe('theirs')
  })

  it('is done when there was nothing to remove', async () => {
    expect(await unregister(unix(temporaryFolder()), fakeGit().git)).toEqual({ isDone: true })
  })
})

const DAY_MS = 24 * 3600 * 1000
const ageBy = (path: string, ageMs: number, now: number): void => {
  const seconds = (now - ageMs) / 1000
  utimesSync(path, seconds, seconds)
}

describe('what the diff launcher leaves behind', () => {
  it('is kept for a day', () => {
    expect(LEFTOVER_TTL_MS).toBe(DAY_MS)
  })

  it("removes this app's own folders once they are a day old, and nothing else", () => {
    const folder = temporaryFolder()
    const now = Date.now()
    const place = (name: string, ageMs: number): string => {
      const path = join(folder, name)
      mkdirSync(join(path, 'before'), { recursive: true })
      writeFileSync(join(path, 'before', 'a.txt'), 'x')
      ageBy(path, ageMs, now)
      return path
    }
    const stale = place(`${LEFTOVER_PREFIX}old`, DAY_MS)
    const fresh = place(`${LEFTOVER_PREFIX}new`, DAY_MS - 60_000)
    const foreign = place('someone-else', 2 * DAY_MS)
    const file = join(folder, `${LEFTOVER_PREFIX}file`)
    writeFileSync(file, 'not a folder')
    ageBy(file, 2 * DAY_MS, now)
    expect(sweep(folder, now)).toBe(1)
    expect([stale, fresh, foreign, file].map((path) => existsSync(path))).toEqual([
      false,
      true,
      true,
      true
    ])
  })

  it.runIf(isUnix)('ages a planted link by itself, never by what it points at', () => {
    const folder = temporaryFolder()
    const outside = temporaryFolder()
    const now = Date.now()
    ageBy(outside, 3 * DAY_MS, now)
    symlinkSync(outside, join(folder, `${LEFTOVER_PREFIX}link`))
    expect(sweep(folder, now)).toBe(0)
    expect(existsSync(outside)).toBe(true)
  })

  it('reads the clock when it is given no time, and removes nothing from a folder that is gone', () => {
    const folder = temporaryFolder()
    mkdirSync(join(folder, `${LEFTOVER_PREFIX}now`))
    expect(sweep(folder)).toBe(0)
    expect(sweep(join(folder, 'missing'))).toBe(0)
  })
})

describe('the real git, as the registration runs it', () => {
  it('answers trimmed output, and a failure as an answer', async () => {
    const version = await realGit(['--version'])
    expect(version.ok).toBe(true)
    expect(version.stdout).toMatch(/^git version \S+/)
    expect(version.stdout).toBe(version.stdout.trim())
    expect(await realGit(['--this-flag-does-not-exist'])).toMatchObject({ ok: false })
  })
})
