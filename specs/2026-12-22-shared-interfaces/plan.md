# Interfaces in files of their own

|            |                                 |
| ---------- | ------------------------------- |
| **Status** | in-progress                     |
| **Issue**  | #332                            |
| **Branch** | `improvement/shared-interfaces` |

## Problem

`LanSessionService.ts` held its class, the exported `SessionPorts` interface and four helper
functions. Nothing said where an interface belongs, so 180 exported interfaces that two or more
files import sat in files named after something else, and 46 class files exported an interface
beside their class.

## Solution

What mainstream TypeScript does: an interface sits beside its one user and gets a file named after
it once a second file imports it; a stateless function stays a function. One addition for this
repo: a class file exports its class and nothing else.

A guard, `check:interfaces`, holds both in `npm run check`, with a baseline that only shrinks.

## Scope

In: the two rules, the guard, moving every interface the rules name. Out: type aliases as the
subject of a rule, private interfaces, helper functions above a class, behaviour of any kind.

## Decisions

| #   | date       | decision                                                                                                                                                                                                                                                                                               |
| --- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D1  | 2026-12-22 | The standard-practice rules, not one interface per file and not static classes (maintainer).                                                                                                                                                                                                           |
| D2  | 2026-12-22 | "Shared" means imported or re-exported by two or more other files under `src/`. Tests do not count.                                                                                                                                                                                                    |
| D3  | 2026-12-22 | A class file exports no interface, shared or not: this is the case that raised the issue.                                                                                                                                                                                                              |
| D4  | 2026-12-22 | A type alias an interface needs moves with it, to a file of its own; type aliases are otherwise not the guard's subject.                                                                                                                                                                               |
| D5  | 2026-12-22 | Left alone: module surfaces, components, and an interface whose file name is taken in another case (`check:case`).                                                                                                                                                                                     |
| D6  | 2026-12-22 | Sixteen stay, in `scripts/lib/interfaceBaseline.ts`: `Sharing/Renderer` and `ImageExport/Renderer` are at the 40-file cap and need a split first; `Channel` names a value of its file; `InputWiring` uses a namespace import; `Opened` shares `Offer.ts` with `OfferSummary`, whose own name is taken. |

## Implementation plan

- [x] 1. Sweep `src/` and count the cases.
- [x] 2. Move them: 260 declarations to files named after them, imports rewritten in `src/` and `tests/`.
- [x] 3. `check:interfaces`, its baseline and its tests; wired into `check:guards`.
- [x] 4. `docs/standards.md`, `CLAUDE.md`.
- [x] 5. `npm run check`, `make e2e`.
- [ ] 6. PR, merge, patch release.

## Validation

- [x] `npm run check`: exit 0, 100% coverage
- [x] `make e2e`: 1071 passed, 10 skipped, 2 failed (the known root-in-container specs)
