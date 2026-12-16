import { expect, test } from '../../Support/fixtures.ts'

// hash:text is served through src/Shared/Ipc and exposed as the channel itself:
// one request object in, a Result out. A request of the wrong shape is refused
// before it reaches the hashing code.

const ABC = {
  md5: '900150983cd24fb0d6963f7d28e17f72',
  sha1: 'a9993e364706816aba3e25717850c26c9cd0d89d',
  sha256: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  sha512:
    'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f',
  crc32: '352441c2'
}

test('a refused request names bad-request and nothing else', async ({ page }) => {
  for (const request of [42, null, 'abc', ['abc'], { text: 42 }, {}]) {
    const refusal = await page.evaluate(async (sent): Promise<string> => {
      // The wrong shapes are the point, so the typed signature is stepped around.
      const hashing: unknown = Reflect.apply(window.api.hashText, window.api, [sent])
      return Promise.resolve(hashing).then(
        () => 'answered',
        (fault: unknown) => String(fault instanceof Error ? fault.message : fault)
      )
    }, request)
    expect(refusal).toMatch(/bad-request/)
  }
})

test('text is digested in main and every digest comes back', async ({ page }) => {
  expect(await page.evaluate(() => window.api.hashText({ text: 'abc' }))).toEqual({
    ok: true,
    value: ABC
  })
})

test('the empty string is a request like any other', async ({ page }) => {
  const digests = await page.evaluate(() => window.api.hashText({ text: '' }))
  if (!digests.ok) throw new Error('hashing the empty string was refused')
  expect(digests.value.sha256).toBe(
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
  )
})

// Zod's fast path builds parsers with the Function constructor, which the CSP
// refuses. It is bundled into the preload and runs jitless, so loading the
// window must report no violation.
test('loading the window reports no content security policy violation', async ({ page }) => {
  const complaints: string[] = []
  page.on('console', (message) => {
    if (/content security policy|unsafe-eval/i.test(message.text())) complaints.push(message.text())
  })
  await page.reload()
  await page.waitForFunction(() => {
    const api: unknown = Reflect.get(window, 'api')
    return (
      typeof api === 'object' && api !== null && typeof Reflect.get(api, 'hashText') === 'function'
    )
  })
  expect(await page.evaluate(() => window.api.hashText({ text: 'abc' }))).toMatchObject({
    value: { crc32: '352441c2' }
  })
  expect(complaints).toEqual([])
})
