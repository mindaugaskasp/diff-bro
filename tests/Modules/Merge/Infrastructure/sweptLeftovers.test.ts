import type * as NodeFs from 'node:fs'
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LEFTOVER_PREFIX } from '../../../../src/Modules/Merge/Domain/GitTool/leftoverPrefix'
import { LEFTOVER_TTL_MS } from '../../../../src/Modules/Merge/Domain/GitTool/leftoverTtlMs'
import { sweptLeftovers } from '../../../../src/Modules/Merge/Infrastructure/sweptLeftovers'

// A folder can vanish between the listing and its age, and Windows refuses to
// remove one a program still holds open.
const faults = vi.hoisted(() => ({ vanished: new Set<string>(), held: new Set<string>() }))

vi.mock('node:fs', async (importOriginal) => {
  const original = await importOriginal<typeof NodeFs>()
  const faulty = {
    lstatSync: (path: string): NodeFs.Stats => {
      if (faults.vanished.has(path)) throw new Error(`ENOENT: ${path}`)
      return original.lstatSync(path)
    },
    rmSync: (path: string, options: NodeFs.RmOptions): void => {
      if (faults.held.has(path)) throw new Error(`EBUSY: ${path}`)
      original.rmSync(path, options)
    }
  }
  return { ...original, ...faulty, default: { ...original, ...faulty } }
})

const world = { folder: '' }
const LATER = Date.now() + LEFTOVER_TTL_MS + 60_000

function leftover(name: string): string {
  const path = join(world.folder, `${LEFTOVER_PREFIX}${name}`)
  mkdirSync(path)
  return path
}

beforeEach(() => {
  world.folder = mkdtempSync(join(tmpdir(), 'diffbro-leftovers-'))
})
afterEach(() => {
  faults.vanished.clear()
  faults.held.clear()
  rmSync(world.folder, { recursive: true, force: true })
})

describe('sweptLeftovers', () => {
  it('counts only the stale folders it removed', () => {
    const [removable, held, vanished] = [leftover('a'), leftover('b'), leftover('c')]
    faults.held.add(held)
    faults.vanished.add(vanished)
    expect(sweptLeftovers(world.folder, LATER)).toBe(1)
    expect([removable, held, vanished].map((path) => existsSync(path))).toEqual([false, true, true])
  })
})
