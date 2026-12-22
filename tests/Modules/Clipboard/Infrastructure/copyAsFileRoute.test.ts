import { describe, expect, it } from 'vitest'
import { FileCopyService } from '../../../../src/Modules/Clipboard/Application/FileCopyService'
import type {
  FileStage,
  StageError
} from '../../../../src/Modules/Clipboard/Application/Ports/FileStage'
import { copyAsFileRoute } from '../../../../src/Modules/Clipboard/Infrastructure/copyAsFileRoute'
import { err } from '../../../../src/Shared/Kernel/err'
import { ok } from '../../../../src/Shared/Kernel/ok'

interface Staged {
  readonly name: string
  readonly bytes: Uint8Array
}

function routeOver(refusal?: StageError): {
  answer: (request: unknown) => Promise<unknown>
  staged: Staged[]
} {
  const staged: Staged[] = []
  const service = new FileCopyService({
    platform: 'linux',
    stage: {
      stage: (name, bytes): ReturnType<FileStage['stage']> => {
        staged.push({ name, bytes })
        return Promise.resolve(refusal ? err(refusal) : ok(`/stage/c-1/${name}`))
      },
      sweep: (): Promise<void> => Promise.resolve()
    },
    pasteboard: {
      text: (): Promise<string> => Promise.resolve(''),
      putText: (): Promise<void> => Promise.resolve(),
      putFlavours: (): Promise<void> => Promise.resolve()
    },
    runProgram: (): Promise<void> => Promise.resolve(),
    environment: (): Record<string, string> => ({})
  })
  return { answer: copyAsFileRoute(service).answer, staged }
}

describe('copyAsFileRoute', () => {
  it('refuses a request with no name, or with content that is neither text nor bytes', async () => {
    const { answer, staged } = routeOver()
    await expect(answer({ name: ' ', content: 'x' })).rejects.toThrow()
    await expect(answer({ name: 'a.txt', content: { path: '/etc/passwd' } })).rejects.toThrow()
    await expect(answer({ name: 'a.txt' })).rejects.toThrow()
    expect(staged).toEqual([])
  })

  it('stages text as its UTF-8 bytes', async () => {
    const { answer, staged } = routeOver()
    await expect(answer({ name: 'a.txt', content: 'é' })).resolves.toEqual(ok({ name: 'a.txt' }))
    expect(staged).toHaveLength(1)
    expect([...(staged[0]?.bytes ?? [])]).toEqual([0xc3, 0xa9])
    expect(typeof staged[0]?.bytes).toBe('object')
  })

  it('stages bytes as they came', async () => {
    const { answer, staged } = routeOver()
    const bytes = new Uint8Array([0, 255, 10])
    await answer({ name: 'b.bin', content: bytes })
    expect(staged[0]?.bytes).toBe(bytes)
  })

  it('answers with the refusal when the bytes could not be staged', async () => {
    await expect(routeOver('too-large').answer({ name: 'a.txt', content: 'x' })).resolves.toEqual(
      err('too-large')
    )
  })
})
