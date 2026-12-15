import { describe, expect, it } from 'vitest'
import { COMMANDS, cliUsage, cliWords, helpText, parseCli, parseOpenWith } from './subject'

const PACKAGED = ['/Applications/Diff Bro.app/Contents/MacOS/Diff Bro']
const DEV = ['/repo/node_modules/electron/dist/electron', '.']
const WINDOWS = String.raw`C:\Program Files\Diff Bro\Diff Bro.exe`
const NOTHING = { command: null, error: null }

const inCwd = (path: string): string => `/cwd/${path}`
const parse = (...words: readonly string[]): ReturnType<typeof parseCli> =>
  parseCli([...PACKAGED, ...words], inCwd)
const commandOf = (...words: readonly string[]): unknown => parse(...words).command
const snippet = (...words: readonly string[]): ReturnType<typeof parseCli> =>
  parse('create', 'snippet', '-i', ...words)

describe('the words of a launch', () => {
  it('survive argv that is missing, empty or not strings at all', () => {
    expect(cliWords(undefined)).toEqual([])
    expect(cliWords([])).toEqual([])
    expect(cliWords([null, undefined, 42, {}])).toEqual([])
    expect(parseCli(undefined)).toEqual(NOTHING)
    expect(parseCli([null, 42, {}])).toEqual(NOTHING)
  })

  it('are empty for a plain launch, packaged or from a checkout of any name', () => {
    expect(cliWords(PACKAGED)).toEqual([])
    expect(cliWords(DEV)).toEqual([])
    expect(cliWords(['/usr/bin/electron', '/Users/x/Projects/diff-bro'])).toEqual([])
    expect(cliWords(['/usr/bin/electron', String.raw`C:\work\checkout`])).toEqual([])
  })

  it('drop the executable, one entry path and every switch', () => {
    expect(cliWords([...PACKAGED, 'compare', 'a.json'])).toEqual(['compare', 'a.json'])
    expect(cliWords([...DEV, 'compare', 'a.json'])).toEqual(['compare', 'a.json'])
    expect(cliWords(['/usr/bin/electron', '/Users/x/src/my-fork', 'compare', 'a/b', 'c'])).toEqual([
      'compare',
      'a/b',
      'c'
    ])
    expect(
      cliWords([...PACKAGED, '--user-data-dir=/tmp/x', 'clipboard', '--enable-logging', 'save'])
    ).toEqual(['clipboard', 'save'])
  })

  it('keep a bare word, which is a verb and not a path', () => {
    expect(cliWords([...PACKAGED, 'frobnicate'])).toEqual(['frobnicate'])
  })
})

describe('a launch that is not a command', () => {
  // An unknown command exits before a window exists, so a launch must never be
  // mistaken for one.
  it('starts the app: no words, a checkout path, or switches that share our flag names', () => {
    expect(parseCli(PACKAGED)).toEqual(NOTHING)
    expect(parseCli(['/usr/bin/electron', '/Users/x/Projects/diff-bro'])).toEqual(NOTHING)
    expect(parseCli([...PACKAGED, '--name'])).toEqual(NOTHING)
    expect(parseCli([...PACKAGED, '--syntax', '--tag', '--hidden'])).toEqual(NOTHING)
  })

  it.each([
    ['frobnicate'],
    ['cb', 'save'],
    ['cb'],
    ['create'],
    ['create', 'diff'],
    ['clipboard'],
    ['clipboard', 'delete'],
    ['mcp', 'serve']
  ])('is reported as unknown, whole: %s %s', (...words) => {
    const said = words.filter((word) => typeof word === 'string')
    expect(parse(...said)).toEqual({ command: null, error: `Unknown command: ${said.join(' ')}` })
  })
})

describe('a word that names something every object has', () => {
  // Looked up as a verb it ran a built-in, and the launch was read as no command at all.
  it.each(['toString', 'constructor', 'valueOf', 'hasOwnProperty', '__proto__'])(
    'is an unknown command like any other: %s',
    (word) => {
      expect(parse(word, 'a.json')).toEqual({
        command: null,
        error: `Unknown command: ${word} a.json`
      })
    }
  )
})

describe('compare', () => {
  it.each([
    [['compare'], 'compare needs a file path.'],
    [['compare', ''], 'compare needs a file path.'],
    [['compare', '   '], 'compare needs a file path.'],
    [['compare', '-weird'], 'compare needs a file path.'],
    [['compare', 'a', 'b', 'c'], 'compare takes at most two files.'],
    [['difftool'], 'compare needs a file path.']
  ])('refuses %j', (words, error) => {
    expect(parse(...words)).toEqual({ command: null, error })
  })

  it('takes one file or two, resolved against the shell that asked', () => {
    expect(commandOf('compare', 'a.json')).toEqual({
      name: 'compare',
      files: ['/cwd/a.json'],
      transient: false
    })
    expect(commandOf('compare', 'a.json', 'b.json')).toMatchObject({
      files: ['/cwd/a.json', '/cwd/b.json']
    })
    expect(parseCli([...PACKAGED, 'compare', 'a.json']).command).toMatchObject({
      files: ['a.json']
    })
  })

  it('marks a difftool launch as throwaway', () => {
    expect(commandOf('difftool', 'before/a.json', 'after/a.json')).toEqual({
      name: 'compare',
      files: ['/cwd/before/a.json', '/cwd/after/a.json'],
      transient: true
    })
  })

  it('drops our own flag names like any switch, and never counts them as files', () => {
    expect(commandOf('compare', 'a.txt', '--name', 'b.txt')).toMatchObject({
      files: ['/cwd/a.txt', '/cwd/b.txt']
    })
  })

  it('takes a path of any length and any characters as it is', () => {
    const long = `/tmp/${'x'.repeat(5000)}`
    const odd = '/tmp/a b\tc\nd é 🙂.json'
    expect(parseCli([...PACKAGED, 'compare', long, odd]).command).toMatchObject({
      files: [long, odd]
    })
  })

  it('keeps a revision side unresolved, as the pair it names, on either side', () => {
    expect(commandOf('compare', 'HEAD~1:src/a.js', 'src/a.js')).toMatchObject({
      files: [{ revision: 'HEAD~1', relPath: 'src/a.js' }, '/cwd/src/a.js']
    })
    expect(commandOf('compare', 'v1.0.0:a.js', 'HEAD:a.js')).toMatchObject({
      files: [
        { revision: 'v1.0.0', relPath: 'a.js' },
        { revision: 'HEAD', relPath: 'a.js' }
      ]
    })
  })

  it('reads a Windows drive as a path, never as a revision', () => {
    expect(commandOf('compare', 'C:/Users/x/a.js')).toMatchObject({
      files: ['/cwd/C:/Users/x/a.js']
    })
  })
})

describe('mergetool, open and backup', () => {
  it.each([
    [['mergetool'], 'mergetool needs LOCAL REMOTE MERGED.'],
    [['mergetool', 'a', 'b'], 'mergetool needs LOCAL REMOTE MERGED.'],
    [['mergetool', 'a', ' ', 'b'], 'mergetool needs LOCAL REMOTE MERGED.'],
    [['open', 'a.json', 'b.json'], 'open takes one file — try compare.'],
    [['backup'], 'backup needs a path to write to.'],
    [['backup', '  '], 'backup needs a path to write to.'],
    [['backup', 'a.zip', 'b.zip'], 'backup takes one path.']
  ])('refuses %j', (words, error) => {
    expect(parse(...words)).toEqual({ command: null, error })
  })

  it('reads the three paths git hands a mergetool, and ignores a fourth', () => {
    expect(commandOf('mergetool', 'L', 'R', 'M')).toMatchObject({ name: 'merge', merged: '/cwd/M' })
    expect(commandOf('mergetool', 'L', 'R', 'M', 'BASE')).toEqual({
      name: 'merge',
      local: '/cwd/L',
      remote: '/cwd/R',
      merged: '/cwd/M'
    })
  })

  it('raises the app for open with no file, or with a blank one', () => {
    expect(parse('open')).toEqual({ command: { name: 'raise' }, error: null })
    expect(commandOf('open', '   ')).toEqual({ name: 'raise' })
  })

  it('opens one file as Open With does, and a revision as a comparison', () => {
    expect(commandOf('open', 'a.json')).toEqual({ name: 'open-with', files: ['/cwd/a.json'] })
    expect(commandOf('open', 'HEAD:a.js')).toEqual({
      name: 'compare',
      files: [{ revision: 'HEAD', relPath: 'a.js' }],
      transient: false
    })
  })

  it('takes one backup destination, resolved against the shell that asked', () => {
    expect(parse('backup', 'out.zip')).toEqual({
      command: { name: 'backup', path: '/cwd/out.zip' },
      error: null
    })
  })
})

describe('the verbs with no file', () => {
  it('reads clipboard save, mcp and create snippet', () => {
    expect(commandOf('clipboard', 'save')).toEqual({ name: 'clipboard-save' })
    expect(commandOf('clipboard', 'save', 'extra')).toEqual({ name: 'clipboard-save' })
    expect(parseCli([...PACKAGED, '--use-mock-keychain', 'mcp']).command).toEqual({ name: 'mcp' })
    expect(commandOf('create', 'snippet')).toEqual({ name: 'create-snippet' })
  })

  it('reads help in every spelling, with its topic', () => {
    expect(commandOf('help')).toEqual({ name: 'help', topic: null })
    expect(commandOf('help', 'compare')).toEqual({ name: 'help', topic: 'compare' })
    expect(commandOf('--help')).toEqual({ name: 'help', topic: null })
    expect(commandOf('-h')).toEqual({ name: 'help', topic: null })
    expect(commandOf('compare', '--help')).toEqual({ name: 'help', topic: 'compare' })
  })
})

describe('create snippet, asked in the terminal', () => {
  it.each([
    [['--name'], '--name needs a value.'],
    [['--name='], '--name needs a value.'],
    [['--name', '--syntax', 'sql'], '--name needs a value.'],
    [['--syntax', '--name', 'X'], '--syntax needs a value.'],
    [['--tag', '--tag', 'x'], '--tag needs a value.'],
    [['--name', 'a', '--name', 'b'], '--name given twice.'],
    [['--syntax=sql', '--syntax', 'json'], '--syntax given twice.']
  ])('refuses %j and never swallows the next word', (flags, error) => {
    expect(snippet(...flags)).toEqual({ command: null, error })
  })

  it('asks with --interactive or -i, wherever it is put', () => {
    for (const words of [
      ['create', 'snippet', '--interactive'],
      ['create', 'snippet', '-i'],
      ['create', 'snippet', '--name', 'X', '-i']
    ]) {
      expect(commandOf(...words)).toMatchObject({ name: 'new-snippet' })
    }
    expect(commandOf('create', 'snippet', '-i')).toEqual({ name: 'new-snippet', flags: {} })
  })

  it('takes the name, the syntax and any number of tags, spaced or with an equals sign', () => {
    expect(
      snippet('--name', 'Prod schema', '--syntax', 'sql', '--tag', 'db', '--tag', 'ops').command
    ).toMatchObject({ flags: { name: 'Prod schema', syntax: 'sql', tag: ['db', 'ops'] } })
    expect(snippet('--name=Quick=fix', '--tag=db').command).toMatchObject({
      flags: { name: 'Quick=fix', tag: ['db'] }
    })
  })

  // The interactive switch is never a value: a flag before it still has none.
  it('refuses a flag whose only follower is the interactive switch', () => {
    expect(parse('create', 'snippet', '--name', '-i')).toEqual({
      command: null,
      error: '--name needs a value.'
    })
  })

  it('reads its flags only from what follows the verb', () => {
    expect(
      parseCli([...PACKAGED, '--tag=early', '--tag=too', 'create', 'snippet', '-i', '--tag=db'])
        .command
    ).toEqual({ name: 'new-snippet', flags: { tag: ['db'] } })
  })

  it('ignores a switch that is not one of its three', () => {
    expect(snippet('--enable-logging', '--name', 'X', 'stray').command).toMatchObject({
      flags: { name: 'X' }
    })
  })
})

describe('an Open With launch', () => {
  it('is nothing for a missing argv, a bare launch, a login-item launch or a dev run', () => {
    expect(parseOpenWith(null)).toBeNull()
    expect(parseOpenWith([])).toBeNull()
    expect(parseOpenWith(PACKAGED)).toBeNull()
    expect(parseOpenWith([WINDOWS, '--hidden'])).toBeNull()
    expect(parseOpenWith(DEV, '/repo')).toBeNull()
    expect(
      parseOpenWith(['/usr/bin/electron', '/repo/build/main/index.js'], '/repo/build/main/index.js')
    ).toBeNull()
  })

  // Any bare word is a verb, so the launch is the CLI's.
  it('is nothing when a verb is present', () => {
    expect(parseOpenWith([WINDOWS, 'compare', 'a.json', 'b.json'])).toBeNull()
    expect(parseOpenWith([WINDOWS, 'help'])).toBeNull()
    expect(parseOpenWith([WINDOWS, 'C:\\a.txt', 'notes'])).toBeNull()
  })

  it('takes every file the launch carries, on either platform, past any switch', () => {
    const files = ['C:\\a.txt', 'C:\\b.txt', 'C:\\c.txt']
    expect(parseOpenWith([WINDOWS, '--enable-logging', ...files, '--no-sandbox'])).toEqual({
      name: 'open-with',
      files
    })
    expect(parseOpenWith([...PACKAGED, '/tmp/a.md'])).toEqual({
      name: 'open-with',
      files: ['/tmp/a.md']
    })
  })

  it('drops the entry script a dev run carries, and only that', () => {
    const entry = '/repo/build/main/index.js'
    expect(parseOpenWith(['/usr/bin/electron', entry, '/tmp/a.txt', '/tmp/b.txt'], entry)).toEqual({
      name: 'open-with',
      files: ['/tmp/a.txt', '/tmp/b.txt']
    })
    expect(parseOpenWith(['/Applications/Diff Bro', '/tmp/a.txt'], null)).toEqual({
      name: 'open-with',
      files: ['/tmp/a.txt']
    })
  })
})

describe('help', () => {
  it('lists every command the parser reads, so the two cannot drift', () => {
    expect(COMMANDS.map((command) => command.topic)).toEqual([
      'compare',
      'difftool',
      'mergetool',
      'open',
      'backup',
      'create',
      'clipboard',
      'mcp',
      'help'
    ])
    for (const command of COMMANDS) {
      expect(cliUsage()).toContain(command.usage)
      expect(commandOf(command.topic, '--help')).toMatchObject({ name: 'help' })
      expect(command.summaryKey).toBe(`cli.${command.topic}.summary`)
      expect(command.detailKey).toBe(`cli.${command.topic}.detail`)
    }
  })

  it('prints the usage in one aligned column, with how to ask for more', () => {
    const lines = cliUsage().split('\n')
    expect(lines[1]).toBe('')
    expect(lines.at(-2)).toBe('')
    expect(lines).toHaveLength(COMMANDS.length + 4)
    expect(COMMANDS.map((command) => command.usage)).toEqual([
      'diffbro compare <file> [<file>]',
      'diffbro difftool <file> <file>',
      'diffbro mergetool <local> <remote> <merged>',
      'diffbro open [<file>]',
      'diffbro backup <path>',
      'diffbro create snippet [--interactive]',
      'diffbro clipboard save',
      'diffbro mcp',
      'diffbro help [<command>]'
    ])
    expect(lines[0]).toBe('diffbro — offline diff viewer')
    expect(lines.at(-1)).toBe('  diffbro help <command> explains one of them.')
    const summaries = lines.slice(2, 2 + COMMANDS.length).map((line) => line.search(/\S+$/) >= 0)
    expect(summaries).toHaveLength(COMMANDS.length)
    const columns = COMMANDS.map((command, index) => {
      const line = lines[2 + index] ?? ''
      return line.indexOf(line.slice(2 + command.usage.length).trim())
    })
    expect(new Set(columns).size).toBe(1)
  })

  it('explains one command, indented under its usage', () => {
    const { text, ok } = helpText('compare')
    expect(ok).toBe(true)
    expect(text.split('\n')[0]).toBe('diffbro compare <file> [<file>]')
    expect(text.split('\n')[1]).toBe('')
    expect(text.split('\n')[2]).toMatch(/^ {2}\S/)
    expect(text.split('\n').length).toBeGreaterThan(3)
    expect(
      text
        .split('\n')
        .slice(2)
        .every((line) => line === '' || line.startsWith('  '))
    ).toBe(true)
  })

  it('answers the usage for no topic, and a failure with the usage for one it does not know', () => {
    expect(helpText()).toEqual({ text: cliUsage(), ok: true })
    const unknown = helpText('nope')
    expect(unknown.ok).toBe(false)
    expect(unknown.text).toContain('No help for "nope"')
    expect(unknown.text).toContain('diffbro compare')
  })
})
