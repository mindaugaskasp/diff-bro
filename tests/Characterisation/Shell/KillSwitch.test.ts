import { describe, expect, it } from 'vitest'
import { installKillSwitch, launchHeadless } from './glueSubject'

const DEV_SERVER = 'http://localhost:5173'
const CANCEL = { cancel: true }
const PASS = { cancel: false }

const PERMISSIONS = [
  'media',
  'geolocation',
  'notifications',
  'clipboard-read',
  'clipboard-sanitized-write',
  'fullscreen',
  'pointerLock',
  'openExternal',
  'midiSysex',
  'unknown'
]

const LOCAL = [
  'diffbro://bundle/index.html',
  'devtools://devtools/bundled/inspector.html',
  'blob:diffbro://bundle/6f1c2a4e-0000-4000-8000-000000000000',
  'data:text/plain;base64,aGk='
]

const REMOTE = [
  'https://example.com/',
  'http://example.com/',
  'https://claude.ai/',
  'wss://example.com/socket',
  'ws://example.com/socket',
  'ftp://example.com/file',
  'http://192.168.1.10:8080/',
  'chrome-extension://abcdef/page.html',
  'about:blank',
  'mailto:someone@example.com',
  'javascript:alert(1)'
]

const DEV_ONLY = [
  `${DEV_SERVER}/`,
  `${DEV_SERVER}/src/main.ts`,
  'ws://localhost:5173/',
  'ws://127.0.0.1:5173/'
]

describe('the session denies every permission', () => {
  it('answers no, once, to each permission a page can ask for', async () => {
    const killSwitch = await installKillSwitch()
    for (const permission of PERMISSIONS) {
      expect(killSwitch.permissionAnswers(permission)).toEqual([false])
    }
  })

  it('answers no in a dev run too', async () => {
    const killSwitch = await installKillSwitch(DEV_SERVER)
    for (const permission of PERMISSIONS) {
      expect(killSwitch.permissionAnswers(permission)).toEqual([false])
    }
  })
})

describe('a packaged build’s requests', () => {
  it('pass for the local schemes, and only those', async () => {
    const killSwitch = await installKillSwitch()
    for (const url of LOCAL) expect(killSwitch.requestAnswers(url)).toEqual([PASS])
  })

  it('are cancelled for anything remote or any other scheme', async () => {
    const killSwitch = await installKillSwitch()
    for (const url of REMOTE) expect(killSwitch.requestAnswers(url)).toEqual([CANCEL])
  })

  it('are cancelled for the dev server’s addresses', async () => {
    const killSwitch = await installKillSwitch()
    for (const url of DEV_ONLY) expect(killSwitch.requestAnswers(url)).toEqual([CANCEL])
  })

  it('treat an empty dev URL as no dev server at all', async () => {
    const killSwitch = await installKillSwitch('')
    for (const url of [...DEV_ONLY, ...REMOTE]) {
      expect(killSwitch.requestAnswers(url)).toEqual([CANCEL])
    }
  })
})

describe('a dev run’s requests', () => {
  it('pass for the dev server and its local sockets', async () => {
    const killSwitch = await installKillSwitch(DEV_SERVER)
    for (const url of DEV_ONLY) expect(killSwitch.requestAnswers(url)).toEqual([PASS])
  })

  it('pass for the local schemes', async () => {
    const killSwitch = await installKillSwitch(DEV_SERVER)
    for (const url of LOCAL) expect(killSwitch.requestAnswers(url)).toEqual([PASS])
  })

  it('are cancelled for everything else', async () => {
    const killSwitch = await installKillSwitch(DEV_SERVER)
    for (const url of [...REMOTE, 'http://127.0.0.1:5173/', 'https://localhost:5173/']) {
      expect(killSwitch.requestAnswers(url)).toEqual([CANCEL])
    }
  })
})

describe('the headless switches', () => {
  it('change nothing unless DIFFBRO_DOCKER is set', async () => {
    expect(await launchHeadless()).toEqual({ switches: [], hardwareAccelerationOffs: 0 })
    expect(await launchHeadless('')).toEqual({ switches: [], hardwareAccelerationOffs: 0 })
  })

  it('turn off Chromium’s sandbox, the GPU and /dev/shm when it is', async () => {
    expect(await launchHeadless('1')).toEqual({
      switches: ['no-sandbox', 'disable-gpu', 'disable-dev-shm-usage'],
      hardwareAccelerationOffs: 1
    })
  })

  it('take any non-empty value as set, even one that reads as off', async () => {
    for (const docker of ['0', 'false', 'no']) {
      expect((await launchHeadless(docker)).switches).toContain('no-sandbox')
    }
  })
})
