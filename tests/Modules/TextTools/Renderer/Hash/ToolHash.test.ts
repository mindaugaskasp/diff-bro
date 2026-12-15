import { describe, expect, it } from 'vitest'
import type { HashClient } from '../../../../../src/Modules/TextTools/Contract/HashClient'
import ToolHash from '../../../../../src/Modules/TextTools/Renderer/Hash/ToolHash.vue'
import { err } from '../../../../../src/Shared/Kernel/err'
import { ok } from '../../../../../src/Shared/Kernel/ok'
import {
  type Panel,
  buttonNamed,
  clipboard,
  isTicked,
  mountPart,
  copyText,
  press,
  textOf,
  toggle,
  typeInto
} from '../ToolPanel/toolPanel'

type FileAnswer = Awaited<ReturnType<HashClient['hashFile']>>

const NOTHING = (): void => undefined

const digestsOf = (
  seed: string
): Record<'md5' | 'sha1' | 'sha256' | 'sha512' | 'crc32', string> => ({
  md5: `md5${seed}`,
  sha1: `sha1${seed}`,
  sha256: `sha256${seed}`,
  sha512: `sha512${seed}`,
  crc32: `crc${seed}`
})

const hashText: HashClient['hashText'] = async ({ text }) => Promise.resolve(ok(digestsOf(text)))

function mountHash(fileAnswers: FileAnswer[] = []): Panel {
  const hashFile: HashClient['hashFile'] = async () => {
    const answer = fileAnswers.shift()
    if (answer === undefined) throw new Error('no file answer scripted')
    return Promise.resolve(answer)
  }
  return mountPart(ToolHash, { copyText, hashText, hashFile })
}

const rowsOf = (panel: Panel): string[] =>
  panel
    .findAll('.th-row')
    .map(
      (row) => `${textOf(row.querySelector('.th-algo'))}=${textOf(row.querySelector('.th-digest'))}`
    )

async function hashTyped(panel: Panel, text: string): Promise<void> {
  await typeInto(panel, 'textarea.th-in', text)
  await panel.settle()
}

describe('ToolHash', () => {
  it('digests typed text with every algorithm at once, and nothing for no text', async () => {
    const panel = mountHash()
    expect(panel.root.querySelector('.th-rows')).toBeNull()
    await hashTyped(panel, 'ab')
    expect(rowsOf(panel)).toEqual([
      'MD5=md5ab',
      'SHA-1=sha1ab',
      'SHA-256=sha256ab',
      'SHA-512=sha512ab',
      'CRC32=crcab'
    ])
    await hashTyped(panel, '')
    expect(panel.root.querySelector('.th-rows')).toBeNull()
  })

  it('shows the digests in upper case when asked', async () => {
    const panel = mountHash()
    await hashTyped(panel, 'ab')
    await toggle(panel.find('.th-chk input'))
    expect(rowsOf(panel)[0]).toBe('MD5=MD5AB')
  })

  it('names the algorithm a pasted digest matches, and marks its row', async () => {
    const panel = mountHash()
    await hashTyped(panel, 'ab')
    expect(panel.root.querySelector('.th-verdict')).toBeNull()
    await typeInto(panel, 'input.th-field', '  SHA256AB  file.iso')
    const verdict = panel.find('.th-verdict')
    expect(textOf(verdict)).toBe('matches SHA-256')
    expect(verdict.classList.contains('ok')).toBe(true)
    expect(panel.find('.th-row.hit .th-algo').textContent).toBe('SHA-256')
  })

  it('says no match for a digest none of them is', async () => {
    const panel = mountHash()
    await hashTyped(panel, 'ab')
    await typeInto(panel, 'input.th-field', 'deadbeef')
    expect(textOf(panel.find('.th-verdict'))).toBe('no match')
    expect(panel.find('.th-verdict').classList.contains('ok')).toBe(false)
    expect(panel.root.querySelector('.th-row.hit')).toBeNull()
  })

  it('copies one digest and ticks only its button', async () => {
    const panel = mountHash()
    await hashTyped(panel, 'ab')
    await press(panel, 'Copy SHA-1')
    expect(clipboard.copied).toEqual(['sha1ab'])
    expect(isTicked(buttonNamed(panel, 'Copy SHA-1'))).toBe(true)
    expect(isTicked(buttonNamed(panel, 'Copy MD5'))).toBe(false)
  })

  it('digests a picked file, named with its size, while the button waits', async () => {
    let release = NOTHING
    const hashFile: HashClient['hashFile'] = async () =>
      new Promise((resolve) => {
        release = (): void => {
          resolve(ok({ name: 'disk.iso', size: 2048, digests: digestsOf('iso') }))
        }
      })
    const panel = mountPart(ToolHash, { copyText, hashText, hashFile })
    await press(panel, 'File')
    expect(panel.root.querySelector('textarea')).toBeNull()
    const choose = buttonNamed(panel, 'Choose a file…')
    choose.click()
    await panel.settle()
    expect(textOf(choose)).toBe('Reading…')
    expect(choose.disabled).toBe(true)
    release()
    await panel.settle()
    expect(textOf(panel.find('.th-fname'))).toBe('disk.iso · 2.0 KB')
    expect(rowsOf(panel)[4]).toBe('CRC32=crciso')
  })

  it('keeps what it had when the picker is cancelled', async () => {
    const panel = mountHash([ok(null)])
    await press(panel, 'File')
    await press(panel, 'Choose a file…')
    expect(panel.root.querySelector('.th-fname')).toBeNull()
  })

  it('names a file that could not be read as failed, with no digests', async () => {
    const panel = mountHash([err('EACCES: permission denied')])
    await press(panel, 'File')
    await press(panel, 'Choose a file…')
    const named = panel.find('.th-fname')
    expect(textOf(named)).toBe('EACCES: permission denied')
    expect(named.classList.contains('bad')).toBe(true)
    expect(panel.root.querySelector('.th-rows')).toBeNull()
  })

  it('goes back to the text and its digests from a file', async () => {
    const panel = mountHash([ok({ name: 'a.bin', size: 1, digests: digestsOf('bin') })])
    await hashTyped(panel, 'ab')
    await press(panel, 'File')
    await press(panel, 'Choose a file…')
    await press(panel, 'Text')
    expect(rowsOf(panel)[0]).toBe('MD5=md5ab')
    expect(panel.root.querySelector('.th-fname')).toBeNull()
  })

  it('draws compact when asked', () => {
    expect(
      mountPart(ToolHash, {
        copyText,
        hashText,
        hashFile: async () => Promise.resolve(ok(null)),
        isCompact: true
      })
        .find('.th')
        .classList.contains('compact')
    ).toBe(true)
  })
})
