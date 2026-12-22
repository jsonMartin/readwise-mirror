# Verification: test harness adoption and core unit tests

Parent spec: [spec](../specs/2026-12-22-test-harness-and-core-tests.md)
Plan: [plan](../plans/2026-12-22-test-harness-and-core-tests.md)

## Commands and results (2026-12-22)

### Harness install and configuration

- `node ~/Developer/obsidian-dev-harness/scripts/harness.mjs init --apply` in the beta
  worktree: created the harness pieces (18 actions) and vendored `.odh/harness.mjs` plus
  `.odh/templates/` (harness v1.7.2).
- `.obsidian-dev-harness.json` edited to record this repo: `unit.runnerKind: "node:test"`,
  `e2e.seed: "sandbox"`, `ci.baseBranch: "beta"`. `build.script: "build"` and
  `build.artifactDir: "."` were detected.
- `node ~/Developer/obsidian-dev-harness/scripts/harness.mjs upgrade --apply` after the
  runner template fix: `update scripts/run-unit-tests.mjs — v1 → v2`.

### Runner defect found and fixed

The first stock `npm run test:unit` with nunjucks-dependent tests failed:

```
Error: Dynamic require of "events" is not supported
run-unit-tests: 7 bundle(s) RED (11 passed, 5 failed)
```

Cause: the runner bundles CommonJS dependencies into an ESM bundle with no `require`
shim. Fix: `banner` in `templates/scripts/run-unit-tests.mjs` (template header bumped to
v2) declaring `require` through `createRequire(import.meta.url)`. The same file and the
selftest assertion were updated in `~/Developer/obsidian-dev-harness` and synced to
`~/.hermes/skills/obsidian-dev-harness`; the vendored `.odh/templates` was refreshed.
The harness selftest ran green with this repo's `node_modules`:

```
53 passed, 0 failed, 0 skipped
```

### Unit suite

```
$ npm run test:unit
run-unit-tests: 7 bundle(s) green (57 passed)
```

57 tests: 7 harness smoke tests plus 50 plugin tests across six files (SC1–SC6).

### Lint, build, audit

```
$ npm run lint
> eslint .            # exit 0, no findings

$ npm run build
created . in 1.2s     # exit 0; 8 TS warnings remain in tests/unit/harness.test.ts (template file: mock-only helpers and one untyped parameter)

$ npm run harness:audit
required pieces complete; harness current (v1.7.2)
optional gaps: typecheck script
```

### Type check

`npx tsc --noEmit --skipLibCheck`: zero diagnostics from the new test files; the eight
known diagnostics in `tests/unit/harness.test.ts` (mock-only helpers imported from the
`obsidian` specifier) remain. No `typecheck` script was added (out of scope).

### Live e2e (Obsidian CLI)

The user was told the run would create and switch to the throwaway vault and answered
yes.

```
$ ODH_YES=1 npm run test:e2e
vault:  odh-e2e-readwise-mirror (persistent)
seed:   7933 file(s) from ~/Library/Application Support/obsidian/Obsidian Sandbox
  ✓ plugin loads without errors
  ✓ loaded version matches manifest.json
  ✓ every registered command belongs to this plugin
  ✓ settings tab renders when the plugin registers one
  ✓ no unexpected error-level console output
  [readwise-mirror.mjs]
  ✓ SC7/KT7 plugin is enabled and loaded
  ✓ SC7/KT7 core commands are registered
  ✓ SC7/KT7 settings tab renders

8 checks, 8 passed, 0 failed
```

## Criterion-by-criterion results

| Criterion | KT | Result | Evidence |
|---|---|---|---|
| SC1 | KT1 | Verified | 5 tests in `tests/unit/highlight-date-utils.test.ts` pass |
| SC2 | KT2 | Verified | 6 tests in `tests/unit/metadata-escape-utils.test.ts` pass |
| SC3 | KT3 | Verified | 16 tests in `tests/unit/template-rendering.test.ts` pass |
| SC4 | KT4 | Verified | 11 tests in `tests/unit/readwise-document-mapper.test.ts` pass |
| SC5 | KT5 | Verified | 8 tests in `tests/unit/file-utils.test.ts` pass |
| SC6 | KT6 | Verified | 4 tests in `tests/unit/frontmatter-utils.test.ts` pass |
| SC7 | KT7 | Verified | 3 e2e checks in `tests/e2e/checks/readwise-mirror.mjs` pass live |
| SC8 | KT8 | Verified with one optional gap | lint exit 0, build exit 0, test:unit 57/57, audit: `optional gaps: typecheck script` |

No behaviour-versus-spec discrepancy was found; no production code changed.

## Changed files

- Added: `.odh/` (CLI and templates), `.obsidian-dev-harness.json`,
  `.github/workflows/pr-tests.yml`, `AGENTS.md` (repository notes plus managed Testing
  block v6), `CONTRIBUTING.md`, `docs/README.md`, `docs/specs/…`, `docs/plans/…`,
  `docs/verification/…`, `scripts/run-unit-tests.mjs`, `scripts/odh.mjs`,
  `scripts/odh-vault.mjs`, `scripts/check-pr-tests.mjs`, `tests/mocks/obsidian.ts`,
  `tests/unit/harness.test.ts`, `tests/unit/*.test.ts` (six files),
  `tests/e2e/run-obsidian-cli.mjs`, `tests/e2e/checks/readwise-mirror.mjs`.
- Modified: `package.json` (harness scripts, `test` → `npm run test:unit`, removed
  jest/babel dev dependencies, added `esbuild`), `package-lock.json`, `.gitignore`,
  `eslint.config.mts` (ignore `.odh/` and `scripts/`), `.vscode/settings.json`.
- Removed: `jest.config.js`, `babel.config.js`, `src/test/__mocks__/`.
- Outside the repo: `~/Developer/obsidian-dev-harness` (runner template v2, selftest)
  and `~/.hermes/skills/obsidian-dev-harness` (same two files). Not committed.

## Limitations

- `HARNESS_VERSION` remains 1.7.2; only the runner template moved to v2. The harness
  clone's change is uncommitted, and no release was cut.
- The e2e vault is persistent and now holds 7,933 seeded files; remove it with
  `node scripts/odh-vault.mjs destroy --name odh-e2e-readwise-mirror --restore-previous`.
- `npx tsc --noEmit` without `--skipLibCheck` fails on the vendored `obsidian` type
  definitions; that is pre-existing and no `typecheck` script was added.
- `tests/unit/harness.test.ts` keeps its template form and still emits typecheck
  diagnostics and build warnings.
- Nothing was committed; the working tree also holds the pre-existing uncommitted edits
  to `src/ui/settings-tab.ts` and `src/ui/template-editor-modal.ts`.
