# Contributing

## Before you start

- Read `AGENTS.md`: it carries the repository notes and the testing policy.
- Work from the `beta` branch (or a worktree of it). Branch your work from `beta` and
  merge it back there.
- Run `npm run test:unit` on a fresh checkout; it must be green before you change
  anything.

## Workflow

1. Branch from `beta`.
2. **Gate 1 — specification.** Write the spec with numbered success criteria, then
   publish it on the issue with `npm run harness:record -- spec --issue N --body-file
   spec.md` and wait for approval. Do not plan or implement yet.
3. **Gate 2 — key-test mapping.** Map each success criterion to an observable test and
   publish it with `npm run harness:record -- key-tests --issue N --body-file
   key-tests.md`; wait for approval of the mapping.
4. Write the approved test first and run it to see it fail for the right reason.
5. Have the failing test reviewed against the spec before implementing.
6. Implement the smallest change that makes it pass, then refactor under a green suite.
7. Keep the suite green: `npm run test:unit`, `npm run build`, `npm run lint`. Run
   `npm run test:e2e` when your change touches UI, settings, or plugin load/unload. The
   e2e run switches Obsidian to the harness test vault for the duration, so do not
   start it while you work in another vault.
8. Publish verification on the pull request, pinned to the tested commit:
   `npm run harness:record -- verification --pr N --body-file verification.md --commit
   <sha>`. The record holds the commands, output, criterion-by-criterion results, and
   limitations, and names the approver, date, and comment link.
9. Commit in the repository's Conventional Commit style: a type, an optional scope, an
   emoji, then the summary. Examples from the log:
   `feat: ✨ declarative settings with legacy fallback`,
   `fix: 🐛 derive mapped dates from filtered highlights`,
   `test: 🧪 add realistic readwise stress fixtures`,
   `refactor(settings): ♻️ shift tab state to plugin.settings`,
   `chore: 🔧 align local deploy and Jest wiring`. One purpose per commit; the body
   says what changed and why.
10. Do not bump `manifest.json`, `versions.json`, or `CHANGELOG.md` by hand.
    `semantic-release` derives the next version from the commit messages on pushes to
    `beta` (prerelease) and `master` (stable).

Small, unambiguous changes such as typo fixes and documentation-only edits skip the
gates. Any behaviour change still needs a success criterion and a test.

Pull requests that change source without changing tests fail CI. If no test is
appropriate (pure refactor, docs, config), ask a maintainer for the `skip-test-check`
label.

## Tests

- Unit tests live in `tests/unit/*.test.ts` and run on `node:test` through
  `scripts/run-unit-tests.mjs`. The `obsidian` import is aliased to
  `tests/mocks/obsidian.ts`; import mock-only helpers from `../mocks/obsidian`.
- e2e checks live in `tests/e2e/checks/*.mjs` and run against a live Obsidian through
  `scripts/odh-vault.mjs` and `tests/e2e/run-obsidian-cli.mjs`.
- Do not edit files that carry an `@odh:template` header, and do not edit the
  `odh:begin testing` block in `AGENTS.md`. `npm run harness:audit` shows what is
  managed and whether it is current.
