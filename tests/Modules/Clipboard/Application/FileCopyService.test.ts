import { describe, expect, it } from 'vitest'
import { FileCopyService } from '../../../../src/Modules/Clipboard/Application/FileCopyService'
import type { FileStage } from '../../../../src/Modules/Clipboard/Application/Ports/FileStage'
import type { ProgramRunner } from '../../../../src/Modules/Clipboard/Application/Ports/ProgramRunner'
import { err } from '../../../../src/Shared/Kernel/err'
import { ok } from '../../../../src/Shared/Kernel/ok'

interface Desk {
  readonly service: FileCopyService
  readonly written: string[]
  readonly runs: Parameters<ProgramRunner>[]
}

const STAGED = '/stage/c-ab12/report.md'

function deskOn(platform: string, stage: FileStage['stage'], runProgram?: ProgramRunner): Desk {
  const written: string[] = []
  const runs: Parameters<ProgramRunner>[] = []
  const service = new FileCopyService({
    platform,
    stage: { stage, sweep: (): Promise<void> => Promise.resolve() },
    pasteboard: {
      text: (): Promise<string> => Promise.resolve(''),
      putText: (): Promise<void> => Promise.resolve(),
      putFlavours: (flavours): Promise<void> => {
        written.push(flavours.map(({ format }) => format).join(' + '))
        return Promise.resolve()
      }
    },
    runProgram:
      runProgram ??
      ((...run): Promise<void> => {
        runs.push(run)
        return Promise.resolve()
      }),
    environment: (): Record<string, string> => ({ PATH: '/bin' })
  })
  return { service, written, runs }
}

const staging: FileStage['stage'] = () => Promise.resolve(ok(STAGED))

describe('FileCopyService', () => {
  it('copies nothing when the bytes could not be staged', async () => {
    const desk = deskOn('linux', () => Promise.resolve(err('too-large')))
    await expect(desk.service.copyBytes('a.bin', new Uint8Array(1))).resolves.toEqual(
      err('too-large')
    )
    expect(desk.written).toEqual([])
  })

  it('answers with the refusal of the copy when the staged path could not be copied', async () => {
    const desk = deskOn('aix', staging)
    await expect(desk.service.copyBytes('report.md', new Uint8Array(1))).resolves.toEqual(
      err('unsupported')
    )
    expect(desk.service.canCopy()).toBe(false)
  })

  it('stages, writes every flavour at once and answers with the staged name', async () => {
    const desk = deskOn('darwin', staging)
    await expect(desk.service.copyBytes('report.md', new Uint8Array(1))).resolves.toEqual(
      ok('report.md')
    )
    expect(desk.written).toEqual(['NSFilenamesPboardType + public.file-url'])
    expect(desk.service.canCopy()).toBe(true)
  })

  it('hands the path to PowerShell in the environment on Windows, beside what it inherits', async () => {
    const desk = deskOn('win32', staging)
    await expect(desk.service.copyPath(String.raw`C:\stage\x.txt`)).resolves.toEqual(ok(null))
    const [command, args, options] = desk.runs[0] ?? []
    expect(command).toBe(String.raw`C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe`)
    expect(args?.join(' ')).not.toContain('x.txt')
    expect(options).toEqual({
      env: { PATH: '/bin', DIFFBRO_CLIP_PATH: String.raw`C:\stage\x.txt` },
      timeout: 10_000
    })
    expect(desk.written).toEqual([])
  })

  it('fails closed when PowerShell cannot run', async () => {
    const desk = deskOn('win32', staging, () => Promise.reject(new Error('not found')))
    await expect(desk.service.copyPath(String.raw`C:\stage\x.txt`)).resolves.toEqual(
      err('clipboard-failed')
    )
  })
})
