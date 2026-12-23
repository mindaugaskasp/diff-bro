import { test } from '../../tests/e2e/Support/fixtures.ts'
import { inStores } from '../../tests/e2e/Support/dialogOpeners.ts'
import { mkdirSync } from 'node:fs'

// The rendered Markdown page as built, on every theme, with the contrast of each ink on its ground.
const OUT = 'design/render/out/markdown-view/built'
const THEMES =
  'light dark solar neon nord sepia dim beacon meridian linen bloom nyan matrix contrast volcano amber tide ember graphite vector'.split(
    ' '
  )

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

test('rendered Markdown page, as built, on 20 themes', async ({ page }) => {
  test.setTimeout(400_000)
  mkdirSync(OUT, { recursive: true })
  await page.setViewportSize({ width: 1280, height: 800 })
  await inStores(
    page,
    `st('tabs').openSnippet({ id: null, initialContent: a, language: 'markdown' }, 'HANDOFF_final.md')`,
    DOC
  )
  await page.waitForTimeout(800)
  await inStores(page, `st('settings').setSidebarCollapsed(true)`)
  await page.locator('input.field-bare').first().fill('HANDOFF_final.md')
  for (const theme of THEMES) {
    await inStores(page, `st('settings').setTheme(a)`, theme)
    await page.waitForTimeout(700)
    await page.mouse.move(1200, 780)
    const found = await page.evaluate(() => {
      const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
      const rgb = (colour) => {
        probe.clearRect(0, 0, 1, 1)
        probe.fillStyle = colour
        probe.fillRect(0, 0, 1, 1)
        const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data
        return [r, g, b, a / 255]
      }
      const over = (top, under) =>
        top.slice(0, 3).map((c, i) => c * top[3] + under[i] * (1 - top[3]))
      const lum = (c) => {
        const [r, g, b] = c.map((v) => {
          const s = v / 255
          return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
        })
        return 0.2126 * r + 0.7152 * g + 0.0722 * b
      }
      const ratio = (a, b) => {
        const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
        return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100
      }
      const sheetEl = document.querySelector('.jira-rendered.page')
      const sheet = rgb(getComputedStyle(sheetEl).backgroundColor)
      const canvas = rgb(getComputedStyle(sheetEl.parentElement).backgroundColor)
      const ink = (sel) => over(rgb(getComputedStyle(sheetEl.querySelector(sel)).color), sheet)
      const ground = (sel) =>
        over(rgb(getComputedStyle(sheetEl.querySelector(sel)).backgroundColor), sheet)
      return {
        body: ratio(ink('.ji-p'), sheet),
        head: ratio(ink('.ji-table th'), sheet),
        link: ratio(ink('.ji-link'), sheet),
        mono: ratio(ink('.ji-mono'), ground('.ji-mono')),
        code: ratio(ink('.ji-code'), ground('.ji-code')),
        quote: ratio(ink('.ji-quote .ji-p'), sheet),
        sheetOnCanvas: ratio(sheet, canvas),
        edge: getComputedStyle(sheetEl).borderTopColor
      }
    })
    console.log(`THEME ${theme} ${JSON.stringify(found)}`)
    await page.screenshot({ path: `${OUT}/${theme}.png` })
    if (theme === 'dark' || theme === 'light') {
      await page
        .getByRole('group', { name: 'Layout' })
        .getByRole('button', { name: 'Column' })
        .click()
      await page.mouse.move(1200, 400)
      await page.waitForTimeout(200)
      await page.screenshot({ path: `${OUT}/${theme}-column.png` })
      await page
        .getByRole('group', { name: 'Layout' })
        .getByRole('button', { name: 'Page' })
        .click()
    }
  }
})
