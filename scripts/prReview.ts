// Posts a PR review as a second identity: GitHub refuses "Request changes" from the author.
// A downgrade to a comment is announced, never silent.
//
//   node scripts/prReview.ts <pr> --event REQUEST_CHANGES --body-file review.md
//
// Identity, first match wins:
//   DIFFBRO_REVIEW_TOKEN   a PAT / installation token for the reviewer
//   DIFFBRO_REVIEW_USER    a second account already in `gh auth login`
//
// See specs/README.md → Landing it.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

interface ReviewRequest {
  readonly pullRequest: string
  readonly event: string
  readonly bodyFile: string
}

interface Reviewer {
  readonly token: string | undefined
  readonly who: string
  readonly effective: string
}

const EVENTS = ['REQUEST_CHANGES', 'COMMENT', 'APPROVE']

function flagOf(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`)
  const given = index > -1 ? process.argv[index + 1] : undefined
  return given === '' ? undefined : given
}

// gh inherits the ambient token unless one is named, so an empty GH_TOKEN would
// silently fall back to the author's account — hence the explicit delete.
function runGh(args: readonly string[], token?: string): string {
  const env = { ...process.env }
  delete env['GH_TOKEN']
  delete env['GITHUB_TOKEN']
  if (token) env['GH_TOKEN'] = token
  // stderr is captured: identityOf expects a 403, and gh printing it would read as a failed review.
  return execFileSync('gh', args, {
    env,
    encoding: 'utf-8',
    stdio: ['ignore', 'pipe', 'pipe']
  }).trim()
}

function reviewToken(): string | undefined {
  const named = process.env['DIFFBRO_REVIEW_TOKEN']
  if (named) return named
  const user = process.env['DIFFBRO_REVIEW_USER']
  if (!user) return undefined
  try {
    return runGh(['auth', 'token', '--user', user])
  } catch {
    throw new Error(`DIFFBRO_REVIEW_USER=${user} is not a logged-in gh account (gh auth login).`)
  }
}

// An App installation token cannot call /user: undefined means a bot, not "unknown".
function identityOf(token: string): string | undefined {
  try {
    return runGh(['api', 'user', '--jq', '.login'], token)
  } catch {
    return undefined
  }
}

function parseArgs(): ReviewRequest {
  const pullRequest = process.argv[2] ?? ''
  const event = (flagOf('event') ?? 'COMMENT').toUpperCase()
  const bodyFile = flagOf('body-file')
  if (!/^\d+$/.test(pullRequest))
    throw new Error('Usage: prReview.ts <pr> [--event E] --body-file F')
  if (!EVENTS.includes(event)) throw new Error(`--event must be one of ${EVENTS.join(', ')}`)
  if (bodyFile === undefined) throw new Error('--body-file is required')
  return { pullRequest, event, bodyFile }
}

// Same identity means GitHub will reject anything stronger than a comment.
function usableToken(
  token: string | undefined,
  login: string | undefined,
  author: string
): string | undefined {
  if (login === undefined || login !== author) return token
  process.stderr.write(
    `! review identity (${login}) is the PR author — GitHub allows only a comment.\n`
  )
  return undefined
}

function resolveReviewer(event: string, author: string): Reviewer {
  const token = reviewToken()
  const login = token === undefined ? undefined : identityOf(token)
  const who = token === undefined ? 'the active gh account' : (login ?? 'the app installation')
  const usable = usableToken(token, login, author)
  if (usable !== undefined || event === 'COMMENT') return { token: usable, who, effective: event }
  process.stderr.write(
    `! no separate review identity configured, so "${event}" was downgraded to a comment.\n` +
      `  Set DIFFBRO_REVIEW_TOKEN or DIFFBRO_REVIEW_USER — see specs/README.md.\n`
  )
  return { token: undefined, who, effective: 'COMMENT' }
}

function main(): void {
  const { pullRequest, event, bodyFile } = parseArgs()
  const body = readFileSync(bodyFile, 'utf-8')
  const repo = runGh(['repo', 'view', '--json', 'nameWithOwner', '--jq', '.nameWithOwner'])
  const author = runGh(['pr', 'view', pullRequest, '--json', 'author', '--jq', '.author.login'])
  const { token, who, effective } = resolveReviewer(event, author)
  const reviews = `repos/${repo}/pulls/${pullRequest}/reviews`
  const fields = ['-f', `event=${effective}`, '-f', `body=${body}`, '--jq', '.html_url']
  const posted = runGh(['api', reviews, '-X', 'POST', ...fields], token)
  process.stdout.write(`${effective} posted by ${who}: ${posted}\n`)
}

try {
  main()
} catch (failure) {
  process.stderr.write(`${failure instanceof Error ? failure.message : String(failure)}\n`)
  process.exit(1)
}
