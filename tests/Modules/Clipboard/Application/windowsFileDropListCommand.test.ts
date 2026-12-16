import { describe, expect, it } from 'vitest'
import { windowsFileDropListCommand } from '../../../../src/Modules/Clipboard/Application/windowsFileDropListCommand'

describe('windowsFileDropListCommand', () => {
  it('names PowerShell by its absolute path under the system root, never a bare name', () => {
    expect(windowsFileDropListCommand(String.raw`D:\Win`).command).toBe(
      String.raw`D:\Win\System32\WindowsPowerShell\v1.0\powershell.exe`
    )
  })

  it('falls back to C:\\Windows when the environment names no system root', () => {
    expect(windowsFileDropListCommand(undefined).command).toBe(
      String.raw`C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe`
    )
  })
})
