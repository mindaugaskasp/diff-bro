import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { type Gate, type Stream, openGate } from './gateSubject'

let folder = ''
let gate: Gate

const pathOf = (name: string): string => join(folder, name)

async function droppedFile(name: string, contents: string): Promise<string> {
  writeFileSync(pathOf(name), contents)
  await gate.allowDrop(pathOf(name))
  return pathOf(name)
}

// Opens a stream that must open, or fails the case.
async function streamOver(left: string, right: string): Promise<Stream> {
  const opened = await gate.openStream(left, right)
  if ('refusal' in opened) throw new Error(`refused: ${opened.refusal}`)
  return opened
}

beforeEach(async () => {
  folder = mkdtempSync(join(tmpdir(), 'diffbro-stream-'))
  mkdirSync(pathOf('profile'))
  gate = await openGate(pathOf('profile'))
})

afterEach(() => {
  rmSync(folder, { recursive: true, force: true })
})

describe('opening a streamed comparison', () => {
  it('aligns two files the window was handed, and answers a token and no path', async () => {
    const left = await droppedFile('left.log', 'a\nb\nc\nd\n')
    const right = await droppedFile('right.log', 'a\nB\nc\nd\ne\n')
    const stream = await streamOver(left, right)
    expect(stream).toMatchObject({
      runs: [
        { isSame: true, leftStart: 0, leftCount: 1, rightStart: 0, rightCount: 1 },
        { isSame: false, leftStart: 1, leftCount: 1, rightStart: 1, rightCount: 1 },
        { isSame: true, leftStart: 2, leftCount: 2, rightStart: 2, rightCount: 2 },
        { isSame: false, leftStart: 4, leftCount: 0, rightStart: 4, rightCount: 1 }
      ],
      additions: 2,
      deletions: 1,
      leftLines: 4,
      rightLines: 5,
      isApproximate: false,
      isTruncated: false,
      maxLines: 4_000_000
    })
    expect(stream.token).toMatch(/^[0-9a-f-]{36}$/u)
    expect(JSON.stringify(stream)).not.toContain(folder)
  })

  it('refuses a pair when either side was not vouched for', async () => {
    const left = await droppedFile('left.log', 'a\n')
    writeFileSync(pathOf('unvouched.log'), 'a\n')
    expect(await gate.openStream(left, pathOf('unvouched.log'))).toEqual({
      refusal: 'not-permitted'
    })
    expect(await gate.openStream(pathOf('unvouched.log'), left)).toEqual({
      refusal: 'not-permitted'
    })
    expect(await gate.openStream(undefined, undefined)).toEqual({ refusal: 'not-permitted' })
  })

  it('never streams a file in the profile folder', async () => {
    const key = await droppedFile(join('profile', 'vault.key'), 'key\n')
    const left = await droppedFile('left.log', 'a\n')
    expect(await gate.openStream(left, key)).toEqual({ refusal: 'not-permitted' })
  })

  it('says a side is unreadable when it is gone', async () => {
    const left = await droppedFile('left.log', 'a\n')
    await gate.allowDrop(pathOf('gone.log'))
    expect(await gate.openStream(left, pathOf('gone.log'))).toEqual({ refusal: 'unreadable' })
  })

  it('indexes a file again once it has changed on disk', async () => {
    const left = await droppedFile('left.log', 'a\nb\n')
    const right = await droppedFile('right.log', 'a\nb\n')
    expect((await streamOver(left, right)).additions).toBe(0)
    writeFileSync(right, 'a\nb\nc\nd\n')
    expect(await streamOver(left, right)).toMatchObject({ additions: 2, rightLines: 4 })
  })
})

describe('reading a window of a streamed comparison', () => {
  let stream: Stream

  beforeEach(async () => {
    const left = await droppedFile('left.log', 'one\ntwo\nthree\n')
    const right = await droppedFile('right.log', 'uno\ndos\n')
    stream = await streamOver(left, right)
  })

  it('serves the lines asked of the side named', async () => {
    const { token } = stream
    expect(await gate.streamLines({ token, side: 'left', from: 1, to: 3 })).toEqual({
      lines: ['two', 'three']
    })
    expect(await gate.streamLines({ token, side: 'right', from: 0, to: 2 })).toEqual({
      lines: ['uno', 'dos']
    })
  })

  it('refuses a token it did not issue', async () => {
    for (const token of ['made-up', undefined, 7]) {
      expect(await gate.streamLines({ token, side: 'left', from: 0, to: 1 })).toEqual({
        refusal: 'no-session'
      })
    }
    expect(await gate.streamLines(null)).toEqual({ refusal: 'no-session' })
  })

  it('refuses a window that is malformed or runs past the side, by that side’s own count', async () => {
    const { token } = stream
    expect(await gate.streamLines({ token, side: 'middle', from: 0, to: 1 })).toEqual({
      refusal: 'bad-args'
    })
    expect(await gate.streamLines({ token, side: 'right', from: 0, to: 3 })).toEqual({
      refusal: 'bad-range'
    })
    expect(await gate.streamLines({ token, side: 'left', from: 0, to: 3 })).toMatchObject({
      lines: ['one', 'two', 'three']
    })
  })

  it('says the side is unreadable when its file has gone since', async () => {
    rmSync(pathOf('left.log'))
    expect(await gate.streamLines({ token: stream.token, side: 'left', from: 0, to: 1 })).toEqual({
      refusal: 'unreadable'
    })
  })

  it('serves nothing once the comparison is closed', async () => {
    await gate.closeStream(stream.token)
    await gate.closeStream(7)
    expect(await gate.streamLines({ token: stream.token, side: 'left', from: 0, to: 1 })).toEqual({
      refusal: 'no-session'
    })
  })

  it('keeps four comparisons open, the oldest closed first', async () => {
    const left = pathOf('left.log')
    const right = pathOf('right.log')
    const later = [
      await streamOver(left, right),
      await streamOver(left, right),
      await streamOver(left, right)
    ]
    const window = { side: 'left', from: 0, to: 1 }
    expect(await gate.streamLines({ token: stream.token, ...window })).toEqual({ lines: ['one'] })
    await streamOver(left, right)
    expect(await gate.streamLines({ token: stream.token, ...window })).toEqual({
      refusal: 'no-session'
    })
    expect(await gate.streamLines({ token: later[0]?.token, ...window })).toEqual({
      lines: ['one']
    })
  })
})
