# Spec: test harness adoption and core unit tests — V1

Status: approved — Gate 1 and Gate 2 verdicts recorded in this file and its plan.

## Objective

Give `readwise-mirror` a local, upgradeable copy of the `obsidian-dev-harness`, tuned
to this repository, and pin the behaviour of the pure core modules with headless unit
tests plus a small set of live-app checks. The harness carries the two-gate
specification and TDD policy into the repository so later changes start from an
approved spec and a failing test.

## Assumptions

- The working checkout is the `beta` worktree
  (`upstream/readwise-mirror.worktrees/beta`), which is on `feat/declarative-settings`
  with uncommitted edits to the settings UI. The harness work stays uncommitted beside
  those edits for the user to review and commit.
- `beta` is the integration branch and the base for the PR gate.
- The live-app layer runs against a vault the harness creates; `Obsidian Sandbox`
  remains the manual deployment target for `npm run deploy:local`.
- The removed jest suite left dead configuration behind. The user approved retiring it.

## Design decisions

- Vendor the harness from the local clone at `~/Developer/obsidian-dev-harness`
  (v1.7.2) into `.odh/`; keep its managed files untouched so `harness:upgrade` works.
  Repository specifics go into `AGENTS.md` outside the managed markers, into
  `CONTRIBUTING.md`, and into `.obsidian-dev-harness.json`.
- Record repository specifics in the state file: build script `build`, artifact
  directory `.`, unit runner `node:test`, e2e vault `persistent` seeded from
  `sandbox`, CI base branch `beta`.
- esbuild is added as a dev dependency because the unit runner bundles with it and the
  repository had none.
- The Obsidian mock is extended with `parseYaml` and `stringifyYaml`, which the
  frontmatter modules import at module load.
- The initial plugin tests are characterization tests: they pin behaviour that already
  ships. A test that fails is a defect finding to record, not a licence to change
  production code.

## Success criteria

- SC1: The date helpers pick the latest `highlighted_at`, the latest `updated_at`, and
  the earliest `created_at` from a highlight list; an empty or missing list returns
  `null`.
- SC2: `escapeValue` leaves an already-quoted YAML scalar alone, quotes plain strings,
  collapses internal newlines to spaces unless `multiline` is set, and emits a `>-`
  block for multiline values. `escapeMetadata` rewrites only the listed fields and maps
  string arrays element by element.
- SC3: The template rendering primitives format dates to `YYYY-MM-DD`, dedupe and
  hyphenate tags, filter deleted, discarded, and note-less highlights according to
  settings, sort by location or chronology, build a Kindle location URL only for books
  with an ASIN and a location, drop the colour name from a highlight's tag list, and
  escape metadata fields when rendering a frontmatter template.
- SC4: `buildReadwiseDocument` counts the filtered highlights, derives `last_highlight_at`
  from the filtered set, brackets single and multiple authors, upgrades cover image
  sizes, and formats tags with and without `#`. `parseAuthors` splits on commas and
  "and". `collectHighlightTags` collects tags from the sorted, filtered highlights.
- SC5: `normalizeFilename` substitutes colons, removes `#`, collapses whitespace, and
  honours `useSlugify`, `slugifySeparator`, and `slugifyLowercase`. `isFileInFolder` and
  `isFolderInReadwiseLibrary` match paths with the folder boundary respected.
- SC6: `sanitizeFrontmatterTemplate` strips the `---` delimiters and trims.
  `validateFrontmatterTemplate` returns `isValidTemplate` false for a Nunjucks syntax
  error, `isValidYaml` false for YAML that does not parse, and both true with a preview
  for a valid template.
- SC7: In a live Obsidian the plugin loads, registers its commands (`download`, `test`,
  `delete`, `update`, and the conditional commands when their settings allow), and
  renders its settings tab.
- SC8: `npm run test:unit`, `npm run lint`, and `npm run build` succeed after the
  changes; `npm run harness:audit` reports no required gap and no optional gap other
  than `typecheck`.

## Commands

- Unit suite: `npm run test:unit`
- Lint: `npm run lint`
- Build: `npm run build` (and `npm run build:dev`)
- Harness audit: `npm run harness:audit`
- Live-app checks: `npm run test:e2e`

## Project structure and expected files

- Harness: `.odh/`, `scripts/`, `tests/mocks/`, `tests/unit/`, `tests/e2e/`, `docs/`,
  `AGENTS.md`, `CONTRIBUTING.md`, `.obsidian-dev-harness.json`,
  `.github/workflows/pr-tests.yml`.
- New tests: `tests/unit/highlight-date-utils.test.ts`,
  `tests/unit/metadata-escape-utils.test.ts`, `tests/unit/template-rendering.test.ts`,
  `tests/unit/readwise-document-mapper.test.ts`, `tests/unit/file-utils.test.ts`,
  `tests/unit/frontmatter-utils.test.ts`,
  `tests/e2e/checks/readwise-mirror.mjs`.
- Removed: `jest.config.js`, `babel.config.js`, `src/test/__mocks__/`.

## Code style

Two-space indent, single quotes, semicolons, 120-column lines (see `biome.json` and the
existing `src/` files). Tests follow the same style.

## Testing strategy (TDD)

Characterization tests for shipped behaviour: each test names the success criterion and
key test it covers (`SC1/KT1 ...`). RED is expected only where the code under test
disagrees with the spec; record such a finding and stop before touching `src/`.

## Boundaries

- Always: run `npm run test:unit`, `npm run lint`, and `npm run build`; keep the e2e
  runner's vault isolation intact.
- Ask first: production code changes in `src/`, dependency changes beyond esbuild,
  removing jest dev dependencies.
- Never: edit files carrying an `@odh:template` header or the managed Testing block;
  write into `Obsidian Sandbox`; commit or push.

## Out of scope

- Fixing defects the characterization tests expose.
- Unit tests for the UI layer (`src/ui/`) and the network layer (`readwise-api.ts`).
- A `typecheck` script: `tsc --noEmit` fails on the vendored `obsidian` type definitions,
  and the harness test imports mock-only helpers from the `obsidian` specifier.

## Gate 1 verdict

Approved by the user in chat on 2026-12-22, through the scope question answered with
"Spec + key-test mapping + unit tests for the pure core (highlight dates, metadata
escaping, template rendering, document mapping, filename normalization, frontmatter
validation) plus a small e2e check set (plugin loads, commands registered, settings tab
renders)".

## Shared context

- Worktree: `upstream/readwise-mirror.worktrees/beta`
- Branch: `feat/declarative-settings` (base `beta`)
- Harness version: 1.7.2
