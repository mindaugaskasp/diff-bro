import { chmodSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  type Files,
  type Machine,
  candidatePaths,
  detectPrograms,
  diskFiles,
  isTrap,
  newestFirst,
  programForEnable,
  searchDirs,
  typedPathRefusal
} from './subject'

const DOCK_PATH = '/usr/bin:/bin:/usr/sbin:/sbin'
const STORE_ALIAS = String.raw`C:\Users\me\AppData\Local\Microsoft\WindowsApps\python.exe`
const TOOLS_PYTHON = '/Library/Developer/CommandLineTools/usr/bin/python3'

function disk(given: {
  programs?: readonly string[]
  folders?: Readonly<Record<string, string[]>>
  links?: Readonly<Record<string, string>>
}): Files {
  return {
    names: (directory) => given.folders?.[directory] ?? [],
    isProgram: (path) => (given.programs ?? []).includes(path),
    realPath: (path) => given.links?.[path] ?? path
  }
}

const machine = (changes: Partial<Machine>): Machine => ({
  language: 'python',
  platform: 'linux',
  env: {},
  home: '/home/me',
  ...changes
})

describe('the folders searched for a program, with no shell asked', () => {
  // A relative entry would resolve against the folder the app was started from.
  it('never include a relative or empty PATH entry', () => {
    const folders = searchDirs(machine({ language: 'php', env: { PATH: '.:bin::/usr/bin' } }))
    expect(folders).toEqual(['/usr/bin', '/usr/bin', '/usr/local/bin'])
  })

  it('are PATH first, then the usual Linux folders', () => {
    expect(searchDirs(machine({ env: { PATH: '/opt/x/bin' } }))).toEqual([
      '/opt/x/bin',
      '/usr/bin',
      '/usr/local/bin',
      '/home/me/.pyenv/shims',
      '/home/me/.local/bin'
    ])
    expect(searchDirs(machine({ platform: 'freebsd', language: 'curl' }))).toEqual([
      '/usr/bin',
      '/usr/local/bin'
    ])
  })

  // A Dock launch gets a PATH without Homebrew.
  it('name Homebrew outright on macOS, and the installers of each language', () => {
    const mac = { platform: 'darwin', home: '/Users/me' }
    expect(searchDirs(machine({ ...mac, env: { PATH: DOCK_PATH } }))).toEqual([
      ...DOCK_PATH.split(':'),
      '/opt/homebrew/bin',
      '/usr/local/bin',
      '/Users/me/.pyenv/shims',
      '/Library/Frameworks/Python.framework/Versions/*/bin',
      '/usr/bin'
    ])
    expect(searchDirs(machine({ ...mac, language: 'php' }))).toEqual([
      '/opt/homebrew/bin',
      '/usr/local/bin',
      '/Users/me/.phpenv/shims',
      '/Users/me/Library/Application Support/Herd/bin'
    ])
    expect(searchDirs(machine({ ...mac, language: 'curl' }))).toEqual([
      '/opt/homebrew/opt/curl/bin',
      '/usr/local/opt/curl/bin',
      '/opt/homebrew/bin',
      '/usr/local/bin',
      '/usr/bin'
    ])
  })

  it('split a Windows Path on semicolons and add the installer folders', () => {
    const windows = { platform: 'win32', home: String.raw`C:\Users\me` }
    expect(
      searchDirs(
        machine({
          ...windows,
          env: { Path: String.raw`C:\Tools;C:\Bin`, LOCALAPPDATA: String.raw`D:\Local` }
        })
      )
    ).toEqual([
      String.raw`C:\Tools`,
      String.raw`C:\Bin`,
      String.raw`D:\Local\Programs\Python\Python3*`,
      String.raw`C:\Program Files\Python3*`,
      String.raw`D:\Local\Programs\Python\Launcher`,
      String.raw`C:\Windows`,
      String.raw`C:\Users\me\scoop\shims`,
      String.raw`C:\ProgramData\chocolatey\bin`
    ])
    expect(searchDirs(machine({ ...windows, language: 'php' }))).toEqual([
      String.raw`C:\php`,
      String.raw`C:\xampp\php`,
      String.raw`C:\laragon\bin\php\*`,
      String.raw`C:\Users\me\scoop\shims`,
      String.raw`C:\ProgramData\chocolatey\bin`
    ])
    expect(
      searchDirs(
        machine({ ...windows, language: 'curl', env: { SystemRoot: String.raw`E:\Win` } })
      )[0]
    ).toBe(String.raw`E:\Win\System32`)
  })
})

describe('the paths a program could be at', () => {
  it('are each folder with the name the platform uses, once', () => {
    expect(candidatePaths(machine({ language: 'curl' }), () => [])).toEqual([
      '/usr/bin/curl',
      '/usr/local/bin/curl'
    ])
    expect(
      candidatePaths(machine({ language: 'php', env: { PATH: '/usr/bin:/usr/bin' } }), () => [])
    ).toEqual(['/usr/bin/php', '/usr/local/bin/php'])
    expect(candidatePaths(machine({}), () => [])[0]).toBe('/usr/bin/python3')
  })

  it('expand a versioned folder by its prefix, in order, and skip what does not match', () => {
    const mac = machine({ platform: 'darwin', home: '/Users/me' })
    const paths = candidatePaths(mac, (directory) =>
      directory === '/Library/Frameworks/Python.framework/Versions' ? ['3.12', '3.11'] : []
    )
    expect(paths.filter((path) => path.includes('Frameworks'))).toEqual([
      '/Library/Frameworks/Python.framework/Versions/3.11/bin/python3',
      '/Library/Frameworks/Python.framework/Versions/3.12/bin/python3'
    ])
    const windows = machine({ platform: 'win32', home: String.raw`C:\Users\me` })
    const found = candidatePaths(windows, (directory) =>
      directory === String.raw`C:\Program Files` ? ['Python312', 'Git', 'Python311'] : []
    )
    expect(found).toContain(String.raw`C:\Program Files\Python311\python.exe`)
    expect(found).toContain(String.raw`C:\Program Files\Python312\py.exe`)
    expect(found).toContain(String.raw`C:\Windows\py.exe`)
    expect(found.some((path) => path.includes('Git'))).toBe(false)
    expect(found.some((path) => path.includes('*'))).toBe(false)
  })

  it('find the PHP of Laragon under each version folder, and the curl Windows ships', () => {
    const windows = machine({ platform: 'win32', home: String.raw`C:\Users\me`, language: 'php' })
    expect(
      candidatePaths(windows, (directory) =>
        directory === String.raw`C:\laragon\bin\php` ? ['php-8.3.6-Win32'] : []
      )
    ).toContain(String.raw`C:\laragon\bin\php\php-8.3.6-Win32\php.exe`)
    expect(candidatePaths({ ...windows, language: 'curl' }, () => [])).toContain(
      String.raw`C:\Windows\System32\curl.exe`
    )
  })
})

describe('a program that opens an installer when run', () => {
  it('is the Windows Store alias, wherever it sits', () => {
    expect(isTrap(STORE_ALIAS, 'win32', disk({}))).toBe(true)
    expect(isTrap('C:/Users/me/windowsapps/python.exe', 'win32', disk({}))).toBe(true)
    expect(isTrap(String.raw`C:\Python312\python.exe`, 'win32', disk({}))).toBe(false)
  })

  it('is the python3 macOS ships, while the Command Line Tools are missing', () => {
    expect(isTrap('/usr/bin/python3', 'darwin', disk({}))).toBe(true)
    expect(isTrap('/usr/bin/python3', 'darwin', disk({ programs: [TOOLS_PYTHON] }))).toBe(false)
    expect(
      isTrap(
        '/usr/bin/python3',
        'darwin',
        disk({ programs: ['/Applications/Xcode.app/Contents/Developer/usr/bin/python3'] })
      )
    ).toBe(false)
    expect(isTrap('/opt/homebrew/bin/python3', 'darwin', disk({}))).toBe(false)
    expect(isTrap('/usr/bin/python3', 'linux', disk({}))).toBe(false)
  })
})

const versions =
  (table: Readonly<Record<string, string>>, asked: string[] = []) =>
  (exe: string): Promise<string | null> => {
    asked.push(exe)
    return Promise.resolve(table[exe] ?? null)
  }

describe('the programs found', () => {
  const linux = machine({ env: { PATH: '/usr/bin' } })

  it('never include one that is not there, and nothing absent is ever run', async () => {
    const asked: string[] = []
    expect(
      await detectPrograms({ ...linux, language: 'php' }, disk({}), versions({}, asked))
    ).toEqual([])
    expect(asked).toEqual([])
  })

  it('never include a trap, which is never run either', async () => {
    const asked: string[] = []
    const windows = machine({
      platform: 'win32',
      home: String.raw`C:\Users\me`,
      env: { Path: String.raw`C:\Users\me\AppData\Local\Microsoft\WindowsApps` }
    })
    const found = await detectPrograms(
      windows,
      disk({ programs: [STORE_ALIAS] }),
      versions({ [STORE_ALIAS]: '3.12.0' }, asked)
    )
    expect(found).toEqual([])
    expect(asked).toEqual([])
  })

  it('never include a program that does not answer as that language', async () => {
    const files = disk({ programs: ['/usr/bin/php'] })
    expect(await detectPrograms({ ...linux, language: 'php' }, files, versions({}))).toEqual([])
  })

  it('are newest first, each version part compared as a number', async () => {
    const files = disk({ programs: ['/usr/bin/python3', '/home/me/.pyenv/shims/python3'] })
    const found = await detectPrograms(
      linux,
      files,
      versions({ '/usr/bin/python3': '3.9.6', '/home/me/.pyenv/shims/python3': '3.12.1' })
    )
    expect(found).toEqual([
      { path: '/home/me/.pyenv/shims/python3', version: '3.12.1' },
      { path: '/usr/bin/python3', version: '3.9.6' }
    ])
    const mixed = ['3.9.6', '3.12.1', '3.11.9', '3.12.0', '4.0.0'].map((version) => ({
      path: version,
      version
    }))
    expect(newestFirst(mixed).map((program) => program.version)).toEqual([
      '4.0.0',
      '3.12.1',
      '3.12.0',
      '3.11.9',
      '3.9.6'
    ])
    expect(mixed[0]?.version).toBe('3.9.6')
  })

  // A symlink, or a merged /bin, reaches one file twice.
  it('list a file once, under the first path it was reached by, and ask it once', async () => {
    const asked: string[] = []
    const files = disk({
      programs: ['/usr/bin/python3', '/usr/local/bin/python3'],
      links: {
        '/usr/bin/python3': '/usr/bin/python3.11',
        '/usr/local/bin/python3': '/usr/bin/python3.11'
      }
    })
    const found = await detectPrograms(
      linux,
      files,
      versions({ '/usr/bin/python3': '3.11.2', '/usr/local/bin/python3': '3.11.2' }, asked)
    )
    expect(found).toEqual([{ path: '/usr/bin/python3', version: '3.11.2' }])
    expect(asked).toEqual(['/usr/bin/python3'])
  })
})

describe('a path the user typed', () => {
  const linux = {
    platform: 'linux',
    isProgram: (path: string): boolean => path === '/opt/py/python3'
  }

  it.each([[''], [42], [null], [undefined], ['/a\0b'], [`/${'a'.repeat(4096)}`]])(
    'is a bad request when it is %j',
    (path) => {
      expect(typedPathRefusal(path, linux)).toBe('bad-request')
    }
  )

  // A UNC path would make the OS reach a file server.
  it('is refused when relative, or on another machine', () => {
    expect(typedPathRefusal('python3', linux)).toBe('not-absolute')
    expect(typedPathRefusal('./bin/python3', linux)).toBe('not-absolute')
    expect(typedPathRefusal('//host/share/php', linux)).toBe('not-absolute')
    const windows = { platform: 'win32', isProgram: (): boolean => true }
    expect(typedPathRefusal(String.raw`\\host\share\php.exe`, windows)).toBe('not-absolute')
    expect(typedPathRefusal(String.raw`php\php.exe`, windows)).toBe('not-absolute')
    expect(typedPathRefusal(String.raw`C:\php\php.exe`, linux)).toBe('not-absolute')
  })

  it('is refused when it is not a program file, or is a trap', () => {
    expect(typedPathRefusal('/etc/passwd', linux)).toBe('not-a-program')
    expect(typedPathRefusal('/opt/py/python3', { ...linux, isTrap: () => true })).toBe(
      'not-a-program'
    )
  })

  it('is taken when absolute for the platform it runs on, and a program', () => {
    expect(typedPathRefusal('/opt/py/python3', linux)).toBeNull()
    expect(typedPathRefusal(`/${'a'.repeat(4095)}`, { ...linux, isProgram: () => true })).toBeNull()
    expect(
      typedPathRefusal(String.raw`C:\php\php.exe`, { platform: 'win32', isProgram: () => true })
    ).toBeNull()
  })
})

const never = (): Promise<never> => Promise.reject(new Error('never asked'))

describe('the program a language is turned on with', () => {
  const found = [
    { path: '/opt/homebrew/bin/python3', version: '3.12.1' },
    { path: '/usr/bin/python3', version: '3.9.6' }
  ]

  it('is the remembered one while it is still a program, with nothing searched or asked', async () => {
    expect(
      await programForEnable({
        known: '/usr/bin/python3',
        isProgram: (path) => path === '/usr/bin/python3',
        detect: never,
        pick: never
      })
    ).toEqual({ path: '/usr/bin/python3' })
  })

  it('is the newest found, and says so when a remembered one has gone', async () => {
    const searching = {
      isProgram: (): boolean => false,
      detect: (): Promise<typeof found> => Promise.resolve(found),
      pick: never
    }
    expect(await programForEnable({ known: null, ...searching })).toEqual({
      path: '/opt/homebrew/bin/python3'
    })
    expect(await programForEnable({ known: '/gone/python3', ...searching })).toEqual({
      path: '/opt/homebrew/bin/python3',
      notice: 'redetected'
    })
  })

  it('is the one the user picks when none is found, or none when they pick nothing', async () => {
    const empty = {
      known: null,
      isProgram: (): boolean => false,
      detect: (): Promise<never[]> => Promise.resolve([])
    }
    expect(
      await programForEnable({ ...empty, pick: () => Promise.resolve('/picked/php') })
    ).toEqual({
      path: '/picked/php'
    })
    expect(await programForEnable({ ...empty, pick: () => Promise.resolve(null) })).toEqual({
      path: null
    })
  })
})

describe('the disk, as finding a program reads it', () => {
  let root = ''

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'diffbro-runner-disk-'))
  })

  afterEach(() => {
    rmSync(root, { force: true, recursive: true })
  })

  it('sees an executable file as a program, and nothing else', () => {
    const program = join(root, 'php')
    writeFileSync(program, '#!/bin/sh\n')
    chmodSync(program, 0o755)
    writeFileSync(join(root, 'notes.txt'), 'hi')
    mkdirSync(join(root, 'folder'))
    expect(diskFiles.isProgram(program)).toBe(true)
    expect(diskFiles.isProgram(join(root, 'folder'))).toBe(false)
    expect(diskFiles.isProgram(join(root, 'missing'))).toBe(false)
    if (process.platform !== 'win32')
      expect(diskFiles.isProgram(join(root, 'notes.txt'))).toBe(false)
  })

  it('lists a folder, and one it cannot read as empty', () => {
    writeFileSync(join(root, 'a'), '')
    expect(diskFiles.names(root)).toEqual(['a'])
    expect(diskFiles.names(join(root, 'missing'))).toEqual([])
  })

  it('follows a link to the file behind it, and leaves a missing path as it is', () => {
    const target = join(root, 'python3.11')
    writeFileSync(target, '')
    symlinkSync(target, join(root, 'python3'))
    expect(diskFiles.realPath(join(root, 'python3'))).toBe(diskFiles.realPath(target))
    expect(diskFiles.realPath(join(root, 'gone'))).toBe(join(root, 'gone'))
  })
})
