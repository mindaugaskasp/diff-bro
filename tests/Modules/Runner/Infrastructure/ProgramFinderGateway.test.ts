import { describe, expect, it } from 'vitest'
import { ProgramFinderGateway } from '../../../../src/Modules/Runner/Infrastructure/ProgramFinderGateway'
import type { Finding } from '../../../../src/Modules/Runner/Infrastructure/Finding'

type Place = ReturnType<Finding['machine']>

describe('ProgramFinderGateway', () => {
  const files = {
    names: (): string[] => [],
    isProgram: (path: string): boolean => path === '/usr/bin/php',
    realPath: (path: string): string => path
  }

  it('judges a typed path by the platform it runs on', () => {
    let platform = 'linux'
    const finder = new ProgramFinderGateway({
      machine: (): Place => ({ platform, env: {}, home: '/home/me' }),
      files: { ...files, isProgram: (): boolean => true },
      versionOf: (): Promise<null> => Promise.resolve(null)
    })
    expect(finder.typedPathRefusal(String.raw`C:\php\php.exe`)).toBe('not-absolute')
    platform = 'win32'
    expect(finder.typedPathRefusal(String.raw`C:\php\php.exe`)).toBeNull()
    expect(
      finder.typedPathRefusal(
        String.raw`C:\Users\me\AppData\Local\Microsoft\WindowsApps\python.exe`
      )
    ).toBe('not-a-program')
  })

  // The trap is judged by the machine it is told of, so this holds on any runner.
  it('skips macOS’s python3 unrun while Apple’s tools are missing, and finds it once they are', async () => {
    const tools = '/Library/Developer/CommandLineTools/usr/bin/python3'
    const installed = new Set(['/usr/bin/python3'])
    const finder = new ProgramFinderGateway({
      machine: (): Place => ({ platform: 'darwin', env: { PATH: '/usr/bin' }, home: '/Users/me' }),
      files: { ...files, isProgram: (path: string): boolean => installed.has(path) },
      versionOf: (): Promise<string> => Promise.resolve('3.9.6')
    })
    expect(await finder.find('python')).toEqual([])
    installed.add(tools)
    expect(await finder.find('python')).toEqual([{ path: '/usr/bin/python3', version: '3.9.6' }])
  })

  it('asks each program found for the language it was asked about', async () => {
    const asked: string[] = []
    const finder = new ProgramFinderGateway({
      machine: (): Place => ({ platform: 'linux', env: {}, home: '/home/me' }),
      files,
      versionOf: (exe, language): Promise<string> => {
        asked.push(`${language} ${exe}`)
        return Promise.resolve('8.3.6')
      }
    })
    expect(await finder.find('php')).toEqual([{ path: '/usr/bin/php', version: '8.3.6' }])
    expect(asked).toEqual(['php /usr/bin/php'])
    expect(finder.isProgram('/usr/bin/php')).toBe(true)
  })

  it('lists programs in PATH order, so a newer copy elsewhere never outranks the one on PATH', async () => {
    const versions = new Map([
      ['/opt/old/bin/python3', '3.9.0'],
      ['/usr/bin/python3', '3.12.0']
    ])
    const finder = new ProgramFinderGateway({
      machine: (): Place => ({
        platform: 'linux',
        env: { PATH: '/opt/old/bin' },
        home: '/home/me'
      }),
      files: { ...files, isProgram: (path: string): boolean => versions.has(path) },
      versionOf: (exe): Promise<string | null> => Promise.resolve(versions.get(exe) ?? null)
    })
    expect((await finder.find('python')).map((program) => program.path)).toEqual([
      '/opt/old/bin/python3',
      '/usr/bin/python3'
    ])
  })
})
