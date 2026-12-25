# Readwise Mirror — repository notes

Obsidian plugin written in TypeScript and bundled by rollup. It mirrors a Readwise
library into an Obsidian vault.

## Layout

- `src/main.ts` is the plugin entry. Logic lives in `src/services/` and `src/utils/`,
  UI in `src/ui/`, shared types in `src/types/`.
- rollup writes `main.js` at the repository root (`output.dir: "."`); the stylesheet
  ships as `styles.css` from `src/ui/styles/styles.css`.
- Imports use the path aliases declared in `tsconfig.json`: `src/…`, `types/…`,
  `utils/…`, `services/…`, `ui/…`, `constants/…`. rollup and the unit runner both
  resolve them; use them in source and tests alike.
- `tests/sample-data.ts` is imported by `src/utils/frontmatter-utils.ts` at runtime. It
  is a fixture, not a test; keep it valid.

## Branches and worktrees

- `beta` is the integration branch; `master` carries stable releases. Branch feature
  work from `beta` and merge it back there.
- The working checkout is the `beta` worktree at
  `upstream/readwise-mirror.worktrees/beta`, registered from the clone at
  `upstream/readwise-mirror`.
- The vault `Obsidian Sandbox` (folder `Obsidian Sandbox/`) is the deployment target
  for `npm run deploy:local`. It is not a test vault; the e2e run keeps its own.

## Commands

| Command | What it does |
|---|---|
| `npm run test:unit` | Headless unit suite (esbuild and `node:test`). |
| `npm run test:e2e` | Live Obsidian run against the harness test vault. |
| `npm run harness:audit` | Report harness gaps and stale managed files. |
| `npm run harness:upgrade` | Refresh the managed harness files. |
| `npm run harness:review` | Check what the community directory's scanner would object to. |
| `npm run harness:record` | Publish a `spec`, `key-tests`, or `verification` record on the issue or PR. |
| `npm run build` | Production bundle at `main.js`. |
| `npm run build:dev` | Development bundle at `main.js`. |
| `npm run lint` | ESLint over `src/` and `manifest.json`. |
| `npm run deploy:local` | Dev bundle, then copy into `$OBSIDIAN_PLUGIN_ROOT`. It stamps a timestamp into the deployed `manifest.json`; never commit that copy. |
| `npm run release:dry-run` | `semantic-release --dry-run`. |

## Commits and releases

- Write Conventional Commits with an emoji after the type, one purpose per commit:
  `feat: ✨ …`, `fix: 🐛 …`, `test: 🧪 …`, `chore: 🔧 …`, `docs: 📝 …`,
  `refactor: ♻️ …`, `build: ⬆️ …`, `style: …`. A scope in parentheses is welcome:
  `refactor(settings): ♻️ …`.
- The body says what changed and why.
- `semantic-release` runs from `.github/workflows/release.yml` on pushes to `master`,
  `main`, and `beta`, and reads these messages through `.releaserc.yaml`. It writes the
  version into `manifest.json`, `versions.json`, and `CHANGELOG.md`. Do not edit those
  files by hand; `beta` carries prerelease versions (`2.4.2-beta.4`).

## Tests and the harness

- `obsidian-dev-harness` v1.10.1 is vendored under `.odh/` (CLI and templates).
  `.obsidian-dev-harness.json` records this repo's configuration: build script `build`,
  artifact directory `.`, unit runner `node:test`, a persistent e2e vault seeded from
  the notes of `Obsidian Sandbox`, and `records: "artifacts"` (records live on the
  issue and pull request).
- Do not edit managed files by hand: `scripts/run-unit-tests.mjs`, `scripts/odh.mjs`,
  `scripts/odh-vault.mjs`, `scripts/check-pr-tests.mjs`, `tests/e2e/run-obsidian-cli.mjs`,
  `.github/workflows/pr-tests.yml`, and the managed Testing block below. Add unit tests
  in `tests/unit/*.test.ts` and e2e checks in `tests/e2e/checks/*.mjs`.
- Unit tests import plugin code through the tsconfig aliases (`utils/…`, `services/…`,
  `src/…`). Import Obsidian APIs from `"obsidian"`; the runner aliases that specifier to
  `tests/mocks/obsidian.ts`. Import mock-only helpers (`__hasNotice`,
  `__registerRequestUrlHandler`, `__resetNotices`, and their kin) from the relative
  path `../mocks/obsidian`, so the alias and the helpers share one module and `tsc`
  does not look for helpers in the real Obsidian types.
- The e2e runner creates and keeps its own vault `odh-e2e-readwise-mirror` under the
  harness root and switches Obsidian to it for the run. Say so before you start one.
  `Obsidian Sandbox` stays untouched.
- `npm run lint` ignores `tests/`, `scripts/`, and `.odh/`.

## Work records

Records belong with the change: publish the spec and the key-test mapping on the
issue, and the verification on the pull request, pinned to the commit it tested:

```bash
npm run harness:record -- spec --issue 42 --body-file spec.md
npm run harness:record -- key-tests --issue 42 --body-file key-tests.md
npm run harness:record -- verification --pr 77 --body-file verification.md --commit <sha>
```

`harness:record` publishes a pull request record with `gh pr-artifact` and an issue
record with `gh issue artifact` (gh 2.108 or later); where the route is unavailable it
posts a marked comment, and says which it did. Approval stays a human comment; the
next record states the approval date. The managed Testing section
below states both gates and the TDD cycle.

<!-- odh:begin testing v12 -->
## Testing

Two layers, no test framework. Unit tests run headless in Node; UI and
app-integration behaviour runs against a live Obsidian through the Obsidian CLI.
Choose the cheapest layer that observes the behaviour.

### Run

```bash
npm run test:unit          # headless, CI-safe, seconds
npm run test:e2e           # live Obsidian, managed test vault (desktop only)
npm run harness:audit      # is the harness complete and current?
npm run harness:review     # what the community directory's scanner would object to
```

**No harness here yet?** `harness:audit` says so and stops. Install it from the
repository — no npm package, one script:

```bash
curl -fsSL https://raw.githubusercontent.com/johannrichard/obsidian-dev-harness/main/install.sh | bash -s -- init --apply
```

That vendors the harness into `.odh/` and adds the scripts above. Read
`README.md` in that repository first. `ODH_REF=v1.6.0` pins a tag;
`ODH_DIR=/path/to/repo` targets a checkout you are not standing in.

### Layer 1 — unit tests (headless)

- `scripts/run-unit-tests.mjs` bundles `tests/unit/**/*.test.ts` with esbuild and
  runs them on Node's built-in `node:test`. Nothing else to install.
- The bare `obsidian` import is aliased to `tests/mocks/obsidian.ts`, so source
  and tests share one mock instance. `requestUrl`, `Notice`, `normalizePath`,
  `Platform` and `requireApiVersion` are real; everything else is a bare class.
- Test logic here: parsing, sorting, filtering, migrations, settings mutation,
  URL/release selection, error mapping, state transitions. Assert on observable
  behaviour, never on private helpers or mock internals.
- When the plugin translates its UI, add unit tests for locale key parity and
  for hard-coded UI text. Typecheck alone catches a missing key only in CI steps
  that run it; these tests run under `npm run test:unit` on every pull request.
  Locale key parity: flatten every locale module and compare its keys to the
  English module; fail on a missing, extra or empty value, and print the key.
  Hard-coded UI text: scan `src/**/*.ts` for string literals in the properties
  that render text (`text:`, `setText`, `setName`, `setDesc`, `setPlaceholder`,
  `setButtonText`, `setTooltip`, `setTitle`); keep a short allowlist of proper
  names and code tokens, and fail with `file:line`. Error logs, command ids and
  storage keys are not UI copy.
- Stub the network with `__registerRequestUrlHandler`. An unstubbed request
  throws on purpose — a test that silently hits the network is a test bug.

### Layer 2 — e2e (Obsidian CLI)

- `tests/e2e/run-obsidian-cli.mjs` builds, installs into the configured sandbox
  vault, reloads the plugin, and checks what only a real app can answer: plugin
  load, command registration, settings/modal DOM, persistence across reload.
- The runner touches only vaults it created: a marked test vault in the harness
  root (outside the repo), with this plugin as the only community plugin. It
  refuses any vault without the `.obsidian/odh-test-vault.json` marker.
- `e2e.vaultMode` picks the lifecycle. The default is `persistent`: the vault is
  kept after the run, reused next time, and its content and `data.json`
  accumulate on purpose, including the notes `e2e.seed` copied from the Sandbox.
  The run never deletes it. Remove it when you want it gone:

  ```bash
  npm run test:e2e -- --destroy-vault
  node scripts/odh-vault.mjs destroy --name odh-e2e-<plugin-id> --restore-previous
  ```

  `ephemeral` builds a fresh vault every run, deletes it afterwards, and reopens
  the vault you were working in.
- A check that reads the command registry must poll. Obsidian empties and
  refills it while the plugin reloads, so a `commands` listing taken right
  after `plugin:reload` comes back empty and then fills a second later.
- Add assertions in `tests/e2e/checks/*.mjs` (`export const checks = [{ name,
  run(ctx) }]`), never by editing the runner: the runner is a managed file.
- UI checks do not run in CI. Keep them local and deterministic.

### Specification and approval gates (mandatory)

For a non-trivial feature, behaviour change, or bug fix, get human approval for
both gates before writing production code or the first failing test. Load the
`spec-driven-development` skill when available.

Records belong with the change, not in the working tree. Publish each one as a
document on the issue or pull request - on GitHub that is an artifact, which
updates in place when republished under the same name:

```bash
npm run harness:record -- spec --issue 42 --body-file spec.md
npm run harness:record -- key-tests --issue 42 --body-file key-tests.md
npm run harness:record -- verification --pr 77 --body-file verification.md --commit <sha>
```

`harness record` publishes a pull request record with `gh pr-artifact` and an
issue record with `gh issue artifact` (gh 2.108 or later); where the route is
unavailable it posts a marked comment and says which it did. A Markdown file in
`docs/` is the record only for a repository with no tracker
(`records: files` in `.obsidian-dev-harness.json`).

1. **Gate 1 - specification.** Write a versioned spec with numbered success
   criteria (SC1, SC2, ...), assumptions, boundaries, and an out-of-scope list.
   Publish it as the `spec` record on the issue, before any pull request. Stop
   and ask: "Approve this spec, or what should change?" Do not plan, write
   tests, or implement before approval.
2. **Gate 2 - key-test mapping.** Derive a key test (KT) for every success
   criterion. Present the mapping line by line: SC to KT, observable behaviour,
   test level, expected file and command, expected RED result. Publish it as
   `key-tests`. Stop and ask: "Do these key tests faithfully cover SC1 to SCn?
   Approve or request changes." No production code starts before approval.

An artifact or a comment is a record, not a permission. The approval itself is
a human comment on the issue or pull request; inside the record you publish next,
state the approval date and nothing about the channel it came through - no
application, client or device name.

After both approvals, use the test-driven cycle below and publish
`verification` against the pull request, pinned to the tested commit: commands,
actual output, criterion-by-criterion results, changed files, and limitations.
Preserve SC and KT identifiers across every record.

### Test-driven development (mandatory)

1. **Write the test first**, at the layer that can observe the behaviour, named
   after the behaviour ("rejects an empty repository without a network call").
2. **Run it and watch it fail for the expected reason.** A new test that passes
   before the code exists proves nothing; fix or delete it. For a bug, the test
   must reproduce the bug.
3. **Stop at RED for human review** against the spec: acceptance criteria,
   edge cases, error paths, expected behaviour. Reviewing a test is cheaper and
   sharper than reviewing a diff. Wait for explicit confirmation before
   implementing; silence is not approval.
4. **Implement the minimum** that turns it green, then refactor under a green
   suite.
5. **Done means the whole suite is green** (`npm run test:unit`), the build
   succeeds, and lint adds no new errors — not "my new test passes". Run
   `npm run test:e2e` when the change touches UI, settings, or load/unload.

Small, unambiguous changes such as typo fixes and documentation-only edits skip
the gates. Pure refactors, docs, and config need the existing suite green rather
than a new test. Any behaviour change still needs an acceptance criterion and a
test. A prototype may skip the full gate sequence only with human agreement, and
it is not done or mergeable without a criterion and a test.

### Writing (mandatory)

Every sentence a person reads follows the `writing-clearly-and-concisely` skill:
documentation, README prose, code comments, commit messages, pull requests, error
strings and UI copy. Code identifiers and quoted program output stay as they are.

The source is `obra/the-elements-of-style`, skill
`skills/writing-clearly-and-concisely`, built on William Strunk Jr.,
*The Elements of Style*, 1918 (Project Gutenberg #37134).

**Install it locally when it is missing**, so every agent working in this repo
finds it without a global setup:

```bash
git clone --depth 1 https://github.com/obra/the-elements-of-style /tmp/eos
mkdir -p .agents/skills/writing-clearly-and-concisely
cp /tmp/eos/skills/writing-clearly-and-concisely/* .agents/skills/writing-clearly-and-concisely/
```

Commit the copy only if the project chooses to vendor the skill; otherwise leave
it untracked. Point the agent at
`.agents/skills/writing-clearly-and-concisely/SKILL.md` when it has no skill
loader of its own.

Without network access, apply the rules directly: active voice; positive form;
definite, concrete language; no needless words; related words together; the
emphatic word last. One paragraph per topic, topic sentence first.

The test is the reader's time. A comment that restates the code wastes it; a
commit message that says "fix stuff" wastes it. Say what changed and why. When a
model wrote the text, read it as prose before committing it — the default is
fluent, not clear.

### Why this is enforced

AI-assisted contributions raise the stakes: generated code looks plausible while
quietly missing requirements, and reviewers read diffs, not behaviour. So the
failing test — reviewed by a human before the implementation — is the cheapest
place to catch a missing requirement, and the harness is the only thing that
notices a regression later. `.github/workflows/pr-tests.yml` runs the unit suite
on every pull request and `scripts/check-pr-tests.mjs` fails any PR that changes
source without touching tests (maintainers can waive with the
`skip-test-check` label). Do not merge agent-written code without an executable
test that would fail if the behaviour changed.

_This section is managed by `obsidian-dev-harness`. Edit freely outside the
`odh:begin`/`odh:end` markers; run `harness:upgrade` to refresh the managed block._
<!-- odh:end testing -->
