import { test } from '../../tests/e2e/Support/fixtures.ts'
import { inStores } from '../../tests/e2e/Support/dialogOpeners.ts'
import { seedLibrary as seedDemoLibrary } from '../../scripts/lib/screenshots/seedLibrary.ts'
import { mkdirSync } from 'node:fs'

// The rendered Markdown view: as it is, and three ways to set it, on the live app.
const OUT = 'design/render/out/markdown-view'
const ONLY = process.env.ONLY?.split(',')

const DOC = `# Handoff: Arcade · graveyard co-op roguelike

Saved 30 Oct 2026 from a planning session. Nothing is built yet: all design and planning is done, implementation starts at **P0 Site: Arcade page + access** (the website side first, deployed and tested by hand behind the home-network check; then P1 Setup and P2 Skeleton plug the game server into it).

Owner wants to be asked when anything is unclear rather than have it assumed; explain plainly. See the [build tracker](https://example.com/tracker) for live status.

## Where everything lives

| What | Link | Notes |
| --- | --- | --- |
| Design canvas (all visual design, Steps 1–10) | https://example.com/artifact/7ghJsYt42TTMCzS2SbFh4V | Step 9 = technical plan, Step 10 = build roadmap. Sprites and cards are drawn **by code** inside the \`.dc.html\` boards. |
| Build tracker (live statuses, tasks, notes) | https://example.com/artifact/XKHucThVXsMcSqLNDMN8cf | Saved data: collection \`phases\`, docs \`p0\`…\`p8\`. Owner ticks things here. |
| Concept doc (game rules, all decisions) | https://example.com/artifact/XoEQm7xCuAQhLJvEvzBnF9 | Source of truth for gameplay. |

## The game in one paragraph

Top-down, endless, co-op wave shooter in the browser (desktop only), up to 4 players per room, max 5 rooms. Guns fire automatically toward the mouse. Timed waves; level-ups mid-fight deal 3 cards; a neutral repo codename like \`rj-roguelike\` is fine.

> Death = spectate, respawn next wave. The run ends when all are down at once.

### First steps

- [x] Agree the concept doc
- [x] Draw every screen on the canvas
- [ ] Deploy the Arcade page behind the home-network check
- [ ] Plug in the game server

1. Clone the repo and install
2. Run the smoke suite
   - only the quick one
3. Open the tracker

\`\`\`sh
pnpm install
pnpm smoke:quick
\`\`\`
`

const LOOKS = {
  today: '',
  // A reading column: prose keeps a measure, the type breathes, tables lose their grid.
  column: `
    .jira-rendered{padding:40px max(32px,calc((100% - 46rem)/2)) 64px !important;font-size:calc(15px * var(--diff-zoom,1)) !important;line-height:1.7 !important}
    .ji-h{margin:1.7em 0 .5em !important;letter-spacing:-.01em}
    h1.ji-h{font-size:calc(28px * var(--diff-zoom,1)) !important;line-height:1.2 !important;margin-bottom:.6em !important}
    h2.ji-h{font-size:calc(20px * var(--diff-zoom,1)) !important}
    h3.ji-h{font-size:calc(16px * var(--diff-zoom,1)) !important}
    .ji-p{margin:.9em 0 !important}
    .ji-list{margin-block:.8em !important}
    .ji-list li{margin-block:.3em !important}
    .ji-list li::marker{color:var(--text-meta)}
    .ji-table{border:0 !important;width:100%;border-collapse:collapse !important;font-size:.93em}
    .ji-table th,.ji-table td{border:0 !important;border-bottom:1px solid var(--border) !important;padding:10px 14px 10px 0 !important;background:none !important;vertical-align:top;text-align:left}
    .ji-table th{font-size:var(--font-xs);font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--text-meta) !important}
    .ji-mono{border:0 !important;background:color-mix(in srgb,var(--text) 9%,transparent) !important;border-radius:5px !important;padding:.12em .4em !important;font-size:.88em !important}
    .ji-code{border:0 !important;background:color-mix(in srgb,var(--text) 6%,transparent) !important;border-radius:var(--radius-lg) !important;padding:14px 16px !important;margin:1.1em 0 !important;line-height:1.6}
    .ji-quote{border-inline-start:2px solid var(--border) !important;padding:.1em 1.1em !important;margin:1.1em 0 !important;color:var(--text-dim)}
    .ji-link{color:var(--accent-ink) !important;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px}
    .ji-task{gap:10px !important}
    .ji-quote .ji-p{margin:.35em 0 !important}
    .ji-table td{overflow-wrap:anywhere}
    .ji-quote .jira-rendered{padding:0 !important;background:none !important;font-size:inherit !important;overflow:visible !important}
  `,
  // The same type on a page: a raised sheet floating on the canvas.
  page: `
    .jira-rendered{background:var(--bg-canvas) !important;padding:28px 24px 48px !important;font-size:calc(15px * var(--diff-zoom,1)) !important;line-height:1.7 !important}
    .dk-sheet{max-width:50rem;margin:0 auto;padding:44px 56px 56px;background:var(--bg-raised);border-radius:var(--radius-lg);box-shadow:var(--shadow-2)}
    .dk-sheet > :first-child{margin-top:0 !important}
    .ji-h{margin:1.7em 0 .5em !important;letter-spacing:-.01em}
    h1.ji-h{font-size:calc(28px * var(--diff-zoom,1)) !important;line-height:1.2 !important;margin-bottom:.6em !important}
    h2.ji-h{font-size:calc(20px * var(--diff-zoom,1)) !important}
    h3.ji-h{font-size:calc(16px * var(--diff-zoom,1)) !important}
    .ji-p{margin:.9em 0 !important}
    .ji-list{margin-block:.8em !important}
    .ji-list li{margin-block:.3em !important}
    .ji-table{border:0 !important;width:100%;border-collapse:collapse !important;font-size:.93em}
    .ji-table th,.ji-table td{border:0 !important;border-bottom:1px solid var(--border) !important;padding:10px 14px 10px 0 !important;background:none !important;vertical-align:top;text-align:left}
    .ji-table th{font-size:var(--font-xs);font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--text-meta) !important}
    .ji-mono{border:0 !important;background:color-mix(in srgb,var(--text) 9%,transparent) !important;border-radius:5px !important;padding:.12em .4em !important;font-size:.88em !important}
    .ji-code{border:0 !important;background:color-mix(in srgb,var(--text) 6%,transparent) !important;border-radius:var(--radius-lg) !important;padding:14px 16px !important;margin:1.1em 0 !important}
    .ji-quote{border-inline-start:2px solid var(--border) !important;padding:.1em 1.1em !important;margin:1.1em 0 !important}
    .ji-link{color:var(--accent-ink) !important;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px}
    .ji-quote .ji-p{margin:.35em 0 !important}
    .ji-table td{overflow-wrap:anywhere}
    .ji-quote .jira-rendered{padding:0 !important;background:none !important;font-size:inherit !important;overflow:visible !important}
  `,
  // Dense but current: full width kept for wide tables, prose held to a measure.
  wide: `
    .jira-rendered{padding:28px 40px 56px !important;font-size:calc(14px * var(--diff-zoom,1)) !important;line-height:1.65 !important}
    .ji-p,.ji-list,.ji-quote,.ji-h{max-width:46rem}
    .ji-table .ji-p{max-width:none}
    .ji-h{margin:1.6em 0 .45em !important;letter-spacing:-.01em}
    h1.ji-h{font-size:calc(24px * var(--diff-zoom,1)) !important;line-height:1.2 !important}
    h2.ji-h{font-size:calc(18px * var(--diff-zoom,1)) !important;padding-bottom:.35em;border-bottom:1px solid var(--border)}
    .ji-p{margin:.8em 0 !important}
    .ji-list li{margin-block:.25em !important}
    .ji-table{border:1px solid var(--border) !important;border-radius:var(--radius-lg);border-collapse:separate !important;border-spacing:0;overflow:hidden;width:100%}
    .ji-table th,.ji-table td{border:0 !important;border-bottom:1px solid var(--border) !important;padding:9px 14px !important;vertical-align:top;text-align:left}
    .ji-table tr:last-child td{border-bottom:0 !important}
    .ji-table th{background:var(--bg-elevated) !important;font-weight:600}
    .ji-mono{border:0 !important;background:color-mix(in srgb,var(--text) 9%,transparent) !important;border-radius:5px !important;padding:.12em .4em !important}
    .ji-code{border:1px solid var(--border) !important;background:color-mix(in srgb,var(--text) 4%,transparent) !important;border-radius:var(--radius-lg) !important;padding:12px 14px !important;max-width:46rem}
    .ji-quote{border-inline-start:2px solid var(--accent) !important;background:color-mix(in srgb,var(--accent) 7%,transparent);border-radius:0 var(--radius) var(--radius) 0;padding:.5em 1em !important;max-width:46rem}
    .ji-link{color:var(--accent-ink) !important;text-decoration:underline;text-underline-offset:3px}
    .ji-quote .ji-p{margin:.2em 0 !important}
    .ji-quote .jira-rendered{padding:0 !important;font-size:inherit !important;overflow:visible !important}
  `
}

test('rendered Markdown: today and three looks', async ({ app, page }) => {
  test.setTimeout(300_000)
  mkdirSync(OUT, { recursive: true })
  await page.setViewportSize({ width: 1280, height: 800 })
  await seedDemoLibrary(page)
  await inStores(
    page,
    `st('tabs').openSnippet({ id: null, initialContent: a, language: 'markdown' }, 'HANDOFF_final.md')`,
    DOC
  )
  await page.waitForTimeout(800)
  await inStores(page, `st('settings').setSidebarCollapsed(true)`)
  await app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0].webContents.setZoomFactor(2)
  })
  await page.setViewportSize({ width: 2560, height: 1600 })
  await page.locator('input.field-bare').first().fill('HANDOFF_final.md')
  await page.evaluate(() => {
    const view = document.querySelector('.jira-rendered')
    const sheet = document.createElement('div')
    sheet.className = 'dk-sheet'
    sheet.append(...view.childNodes)
    view.append(sheet)
  })
  for (const theme of ['dark', 'light']) {
    await inStores(page, `st('settings').setTheme(a)`, theme)
    await page.waitForTimeout(700)
    for (const [name, css] of Object.entries(LOOKS)) {
      if (ONLY && !ONLY.includes(name)) continue
      await page.evaluate((look) => {
        document.querySelector('#dk-look')?.remove()
        const style = document.createElement('style')
        style.id = 'dk-look'
        style.textContent = look
        document.head.append(style)
      }, css)
      await page.mouse.move(2400, 1500)
      await page.waitForTimeout(300)
      await page.evaluate(() => document.querySelector('.jira-rendered').scrollTo(0, 0))
      await page.screenshot({ path: `${OUT}/${name}-${theme}.png` })
      await page.evaluate(() => document.querySelector('.jira-rendered').scrollTo(0, 99999))
      await page.waitForTimeout(150)
      await page.screenshot({ path: `${OUT}/${name}-${theme}-end.png` })
    }
  }
})
