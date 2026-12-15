import { describe, expect, it } from 'vitest'
import { preloadChannels } from '../../scripts/lib/packagedSmoke.mjs'

const BUNDLE = `
const openLinkChannel = defineChannel({
  name: "link:open",
  method: "openLink",
  request: unknown()
});
const hashTextChannel = defineChannel({ name: 'hash:text', method: 'hashText' });
const versionOf = (answer) => sendSync("app:version", {});
const again = defineChannel({ name: "link:open", method: "openLink" });
`

describe('preloadChannels, read off the bundled preload', () => {
  it('collects every channel the bundle defines, once, and no name it only sends', () => {
    expect(preloadChannels([BUNDLE])).toEqual(['hash:text', 'link:open'])
  })
})
