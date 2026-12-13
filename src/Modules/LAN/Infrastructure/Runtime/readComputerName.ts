export interface Computer {
  readonly platform: string
  readonly env: Readonly<Record<string, string | undefined>>
  readonly hostname: () => string
  // Runs a program and answers what it printed. No shell.
  readonly run: (file: string, args: string[]) => Promise<string>
}

// macOS keeps the friendly name only in ComputerName; the host name is the DNS label.
async function macName({ run, hostname }: Computer): Promise<string> {
  try {
    const name = (await run('/usr/sbin/scutil', ['--get', 'ComputerName'])).trim()
    return name === '' ? hostname() : name
  } catch {
    return hostname()
  }
}

export async function readComputerName(computer: Computer): Promise<string> {
  const { platform, env, hostname } = computer
  if (platform === 'darwin') return macName(computer)
  const windowsName = platform === 'win32' ? env['COMPUTERNAME'] : undefined
  return windowsName === undefined || windowsName === '' ? hostname() : windowsName
}
