import { describe, expect, it } from 'vitest'
import { ExportService } from '../../../../src/Modules/Comparison/Application/ExportService'
import { err } from '../../../../src/Shared/Kernel/err'
import { ok } from '../../../../src/Shared/Kernel/ok'
import { TARGET, type World, deskOver, filesOver, newWorld } from './comparisonWorld'

const CALLER = { window: 1 }
const serviceOver = (world: World): ExportService =>
  new ExportService(filesOver(world), deskOver(world))

describe('ExportService', () => {
  it('asks main for the target by format and name, asks where over the caller, and writes the text', async () => {
    const world = newWorld()
    world.savePath = '/out/diff.html'
    const asked = { text: '<p>x</p>', name: 'a ↔ b', format: 'html' }
    expect(await serviceOver(world).exportFile(asked, CALLER)).toEqual(
      ok({ path: '/out/diff.html' })
    )
    expect(world.asked).toEqual([
      ['target', 'html', 'a ↔ b'],
      ['save', TARGET, CALLER]
    ])
    expect(Buffer.from(world.disk.get('/out/diff.html') ?? []).toString()).toBe('<p>x</p>')
  })

  it('writes nothing when the dialog is closed', async () => {
    const world = newWorld()
    expect(await serviceOver(world).exportFile({ text: 'x', format: 'html' }, CALLER)).toEqual(
      err('cancelled')
    )
    expect(world.disk.size).toBe(0)
  })

  it.each([[{ format: 'html' }], [{ text: 7, format: 'html' }], [{}]])(
    'refuses %j before any dialog',
    async (asked) => {
      const world = newWorld()
      world.savePath = '/out/x'
      expect(await serviceOver(world).exportFile(asked, CALLER)).toEqual(err('bad-args'))
      expect(world.asked.some(([kind]) => kind === 'save')).toBe(false)
    }
  )

  // A folder the person cannot write to is theirs to fix, not an app fault to report.
  it('answers not-written when the file cannot be written where the person chose', async () => {
    const world = newWorld()
    world.savePath = '/locked/diff.html'
    const service = new ExportService(
      {
        ...filesOver(world),
        keepText: async (): Promise<void> => Promise.reject(new Error('EACCES'))
      },
      deskOver(world)
    )
    expect(await service.exportFile({ text: 'x', format: 'html' }, CALLER)).toEqual(
      err('not-written')
    )
  })

  it('refuses a format main has no target for', async () => {
    const world = newWorld()
    world.target = null
    world.savePath = '/out/x'
    expect(await serviceOver(world).exportFile({ text: 'x', format: 'exe' }, CALLER)).toEqual(
      err('bad-args')
    )
  })
})
