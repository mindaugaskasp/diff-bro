import { open, rename, rm } from 'node:fs/promises'

const OWNER_ONLY = 0o600

// Written beside, flushed and renamed in, readable by its owner alone, so a
// crash mid-write cannot leave half a file.
export async function replaceFile(path: string, contents: string | Uint8Array): Promise<void> {
  const beside = `${path}.tmp`
  await rm(beside, { force: true })
  const opened = await open(beside, 'wx', OWNER_ONLY)
  try {
    await opened.writeFile(contents)
    await opened.sync()
  } finally {
    await opened.close()
  }
  await rename(beside, path)
}
