// Mints the reviewer identity's GitHub App installation token (exchanged for a JWT
// signed with the app's key; valid an hour) and prints only the token:
//
//   DIFFBRO_REVIEW_TOKEN=$(node scripts/reviewToken.ts)
//
// Env:
//   DIFFBRO_REVIEW_APP_ID   the App ID from the app's settings page
//   DIFFBRO_REVIEW_KEY      path to the downloaded .pem — keep it OUT of this repo
//   DIFFBRO_REVIEW_REPO     owner/name (default: this repo's origin)
//
// See specs/README.md → The review identity.
import { execFileSync } from 'node:child_process'
import { createSign } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { z } from '../src/Shared/Kernel/z.ts'

const InstallationSchema = z.object({ id: z.number() })
const AccessTokenSchema = z.object({ token: z.string() })
const ErrorBodySchema = z.object({ message: z.string().optional() })

const base64Url = (text: string): string => Buffer.from(text).toString('base64url')

// App endpoints need `Authorization: Bearer <JWT>`, which `gh api` does not send.
function appJwt(appId: string, pem: string): string {
  const now = Math.floor(Date.now() / 1000)
  // Backdated a minute: a slow local clock would otherwise issue it in the future.
  const claims = { iat: now - 60, exp: now + 540, iss: appId }
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const signing = `${header}.${base64Url(JSON.stringify(claims))}`
  const signer = createSign('RSA-SHA256')
  signer.update(signing)
  return `${signing}.${signer.sign(pem, 'base64url')}`
}

async function fetchGitHub(path: string, jwt: string, method = 'GET'): Promise<unknown> {
  const response = await fetch(`https://api.github.com${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${jwt}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    }
  })
  const body: unknown = await response.json()
  if (response.ok) return body
  const reason = ErrorBodySchema.safeParse(body).data?.message ?? 'unknown error'
  throw new Error(`GitHub ${String(response.status)} on ${path}: ${reason}`)
}

function need(name: string, hint: string): string {
  const setting = process.env[name]
  if (!setting) throw new Error(`${name} is not set — ${hint}`)
  return setting
}

function currentRepo(): string {
  const named = process.env['DIFFBRO_REVIEW_REPO']
  if (named) return named
  return execFileSync('gh', ['repo', 'view', '--json', 'nameWithOwner', '--jq', '.nameWithOwner'], {
    encoding: 'utf-8'
  }).trim()
}

async function main(): Promise<void> {
  const appId = need('DIFFBRO_REVIEW_APP_ID', 'find it on the app’s settings page')
  const keyPath = need('DIFFBRO_REVIEW_KEY', 'the path to the app’s .pem private key')
  const jwt = appJwt(appId, readFileSync(keyPath, 'utf-8'))
  // The installation that covers THIS repo: an app on several repos has several.
  const installation = InstallationSchema.parse(
    await fetchGitHub(`/repos/${currentRepo()}/installation`, jwt)
  )
  const path = `/app/installations/${String(installation.id)}/access_tokens`
  const { token } = AccessTokenSchema.parse(await fetchGitHub(path, jwt, 'POST'))
  process.stdout.write(`${token}\n`)
}

main().catch((failure: unknown) => {
  process.stderr.write(`${failure instanceof Error ? failure.message : String(failure)}\n`)
  process.exit(1)
})
