import { ISSUE_ENDPOINT } from './issueEndpoint'
import { MAX_ISSUE_URL } from './maxIssueUrl'
import { redactSensitive } from '../ErrorLog/redactSensitive'

const MAX_TITLE = 120

// The message is anonymised first: this address leaves the machine.
function cleanTitle(raw: unknown, homeDir: string | undefined): string {
  if (typeof raw !== 'string') return ''
  const text = redactSensitive(raw, { homeDir })
    .replaceAll(/[\p{Cc}\p{Cf}]/gu, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim()
  return text.length > MAX_TITLE ? `${text.slice(0, MAX_TITLE - 1)}…` : text
}

const fullBody = (title: string, environment: readonly string[]): string =>
  [
    '### What happened',
    '',
    title || '_Describe the problem here._',
    '',
    '### Steps to reproduce',
    '',
    '1. ',
    '',
    ...environment,
    '',
    '### Log',
    '',
    'Paste the log here — the error dialog has a Copy log button.',
    ''
  ].join('\n')

const environmentLines = (
  appVersion: string | undefined,
  platform: string | undefined
): string[] => [
  '### Environment',
  '',
  `- Diff Bro ${(appVersion ?? '') || 'unknown'}`,
  `- ${(platform ?? '') || 'unknown'}`
]

// URLSearchParams encodes it, so a message can add no parameter and no
// fragment.
const urlFor = (title: string, body: string): string => {
  const params = new URLSearchParams()
  if (title) params.set('title', title)
  params.set('body', body)
  return `${ISSUE_ENDPOINT}?${params.toString()}`
}

interface Issue {
  readonly title?: unknown
  readonly appVersion?: string
  readonly platform?: string
  readonly homeDir?: string
}

// A fixed-origin issue URL with an anonymised title and body; past the
// length a browser takes, the body is the environment alone.
export function buildIssueUrl({ title, appVersion, platform, homeDir }: Issue = {}): string {
  const safeTitle = cleanTitle(title, homeDir)
  const environment = environmentLines(appVersion, platform)
  const full = urlFor(safeTitle, fullBody(safeTitle, environment))
  return full.length <= MAX_ISSUE_URL ? full : urlFor(safeTitle, environment.join('\n'))
}
