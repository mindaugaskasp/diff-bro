import { test, expect } from './fixtures.mjs'

// hash:text is the first channel served through src/Shared/Ipc, and the preload
// exposes it as the channel itself: one request object in, a Result out. These
// pin what the renderer sees: published vectors on success, a refusal that
// never reaches the hashing code on a request of the wrong shape.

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
    const refusal = await page.evaluate(
      (value) =>
        window.api.hashText(value).then(
          () => 'answered',
          (fault) => String(fault.message)
        ),
      request
    )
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
  expect(digests.value.sha256).toBe(
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
  )
})

// Zod's fast path builds parsers with the Function constructor, which the CSP
// refuses. It is bundled into the preload and runs jitless, so loading the
// window must report no violation.
test('loading the window reports no content security policy violation', async ({ page }) => {
  const complaints = []
  page.on('console', (message) => {
    if (/content security policy|unsafe-eval/i.test(message.text())) complaints.push(message.text())
  })
  await page.reload()
  await page.waitForFunction(() => typeof window.api?.hashText === 'function')
  expect(await page.evaluate(() => window.api.hashText({ text: 'abc' }))).toMatchObject({
    value: { crc32: '352441c2' }
  })
  expect(complaints).toEqual([])
})
