import { describe, expect, it } from 'vitest'
import {
  type Finding,
  ProgramFinderGateway
} from '../../../../src/Modules/Runner/Infrastructure/ProgramFinderGateway'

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
})
