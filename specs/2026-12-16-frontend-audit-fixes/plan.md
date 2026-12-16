# Frontend audit fixes

Branch: `perf/frontend-audit`. The findings of the 2026-12-16 frontend audit
(performance, accessibility and two correctness races), each verified in the
code before it was changed.

## Findings

| id  | change | test / measurement | status |
| --- | ------ | ------------------ | ------ |
| 1   | `followEditorText` runs `useEditorText().attach` in its own `effectScope(true)` and hands back the stop; `MonacoInput` and `DiffPane` call it in `destroy()`, the merge panes reuse it. | Red first: `MonacoInput.test.ts` / `DiffPane.test.ts` "no longer follows the code zoom" — a destroyed editor's `updateOptions` was still called on a zoom change. | done |
| 2   | `vault.tick()` moves `now` only when a diff expires; countdown chips read `countdownClock`, woken by `useVaultClock` at the next chip turnover or expiry (`countdownDelay`). | Red first: `groupActions.test.ts` — 60 idle ticks read the lists 61 times before, 1 after. `countdownDelay.test.ts`, `useVaultClock.test.ts` with fake timers. | done |
| 3   | One computed id→index map per list (`SnippetsPanel`), the index `useDiffRows` already holds (`SavedDiffsSection`). | Red first: `SnippetsPanel.test.ts` first drag in a library with no `order` moved nothing (index -1). 50-row library: 51 orderings on mount before, 1 after. | done |
| 4   | Renderer minified with esbuild, `sourcemap: 'hidden'`; `electron-builder.yml` leaves `build/**/*.map` out. | `build/renderer` (no maps) 35.9 → 18.9 MB; main entry 9.67 → 4.99 MB; shared `ui` chunk 1.06 → 0.59 MB. No `sourceMappingURL` in any bundle. | done |
| 5   | `followEditorTheme` defines the Monaco theme for the first editor and installs the one window-wide watcher; editors only name it. | `diffWorkbench.test.ts`: 3 editors + 1 switch → 1 apply at creation, 1 per switch (3 and 3 before). | done |
| 6   | Persistent `role="status" aria-live="polite"` region (`display: contents`) around the notice. | Red first: `App.test.ts` live region present before the notice, same node after. | done |
| 7   | `useFocusReturn` in `DialogShell`, the Mermaid viewer and the command palette. | Red first: three mount tests, focus lands back on the opener; an opener gone from the page is skipped. | done |
| 8   | `showNothing` retires in-flight drawings; every Mermaid task goes through `withMermaid` (one at a time, each sets its own config); the diagram desk sanitises with DOMPurify; ESLint bans `parseFromString(…, 'text/html')` in `src/` outside `MermaidDiagram.vue`. | Red first: `MermaidDiagram.test.ts` cleared source, `withMermaid.test.ts` theme kept across a queued reading. `sanitizedSvg.test.ts`. | done |
| 9   | `Reflect.get(useSettingsStore(), …)` shims, "inferred from JavaScript" and "still legacy" notes removed. | Existing suites. | done |

## Decisions

| #   | Decision |
| --- | -------- |
| D1  | Countdown chips tick each second whenever one reads under an hour, not only in the last minute: the copy (`{minutes}m {seconds}s left`) shows seconds there, and rewording `en.json` is out of scope. Above an hour they wake once a minute, just after the minute turns. |
| D2  | `vault.now` (Home's day buckets) now moves on an expiry or a reload, not every second; a window left open across midnight keeps yesterday's buckets until then. |
| D3  | Minified stacks keep file:line:col but lose function names; the hidden maps stay in `build/` on the machine that built, and no map ships. |
| D4  | DOMPurify runs in the App's diagram desk (`sanitizedSvg`), not in `MermaidDiagram.vue`: a module's renderer may import no npm package. Its profile allows HTML only inside a `foreignObject` label, which Mermaid's class and state diagrams draw with. `dompurify` is a direct dependency at the version Mermaid and Monaco already ship; `npm audit` still reads 19. |
| D5  | `tests/e2e/Modules/QuickLook/toolsFill.spec.ts` (JSON, XML) fails on the macOS host before and after these changes alike (box heights 64/64/64); it is not caused here. |
