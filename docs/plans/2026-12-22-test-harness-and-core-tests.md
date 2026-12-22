# Plan: test harness adoption and core unit tests

Parent spec: [spec](../specs/2026-12-22-test-harness-and-core-tests.md)

## Tasks

1. Vendor the harness (`.odh/`, `scripts/`, `tests/`, `docs/`, `CONTRIBUTING.md`,
   `AGENTS.md`, `.obsidian-dev-harness.json`, `.github/workflows/pr-tests.yml`).
2. Configure repository specifics in `.obsidian-dev-harness.json` and record them in
   `AGENTS.md` and `CONTRIBUTING.md`.
3. Retire the jest remains: remove `jest.config.js`, `babel.config.js`,
   `src/test/__mocks__/`, jest dev dependencies, and the `.vscode` jest setting; set
   `test` to `npm run test:unit`; add `esbuild`.
4. Extend `tests/mocks/obsidian.ts` with `parseYaml` and `stringifyYaml`.
5. Write the unit tests listed under the key-test mapping and the e2e check module.
6. Verify: `npm run test:unit`, `npm run lint`, `npm run build`, `npm run harness:audit`.

## Key-test mapping (Gate 2)

| Spec criterion | Key test | Observable behaviour | Test level | File / command | Expected RED result |
|---|---|---|---|---|---|
| SC1 | KT1 | Latest highlighted and updated date, earliest created date, `null` for empty lists | unit | `tests/unit/highlight-date-utils.test.ts` via `npm run test:unit` | Green (characterization) |
| SC2 | KT2 | Quoting, newline collapsing, multiline block, field selection, array mapping | unit | `tests/unit/metadata-escape-utils.test.ts` | Green (characterization) |
| SC3 | KT3 | Date slices, tag dedupe, highlight filter and sort, Kindle URL, colour tag removal, frontmatter escaping | unit | `tests/unit/template-rendering.test.ts` | Green (characterization) |
| SC4 | KT4 | Filtered count, filtered last highlight date, author brackets, cover resize, tag formats, author split | unit | `tests/unit/readwise-document-mapper.test.ts` | Green (characterization) |
| SC5 | KT5 | Filename normalization with and without slugify; folder boundary checks | unit | `tests/unit/file-utils.test.ts` | Green (characterization) |
| SC6 | KT6 | Delimiter stripping; template error, YAML error, and valid template results | unit | `tests/unit/frontmatter-utils.test.ts` | Green (characterization) |
| SC7 | KT7 | Plugin enabled and loaded, commands registered, settings tab renders | e2e | `tests/e2e/checks/readwise-mirror.mjs` via `npm run test:e2e` | Green on a healthy install |
| SC8 | KT8 | Suite, lint, build, and audit results | verification | commands in the spec | All succeed |

The tests pin behaviour that already ships, so the expected result is green. A red test
is a defect finding: record it in the verification file and stop before changing `src/`.

## Risk and mitigation

- The mock lacks APIs the frontmatter modules import. Mitigation: `parseYaml` and
  `stringifyYaml` added before the tests run.
- `ReadwiseEnvironment` reads `window.moment` inside its date filter. Mitigation:
  frontmatter validation tests use templates without the `date` filter.
- The e2e runner switches Obsidian to its own vault. Mitigation: run it only after the
  user has been told, and never in parallel with another Obsidian session.

## Gate 2 verdict

Approved by the user in chat on 2026-12-22 with the same scope answer that approved the
spec; the mapping above covers every success criterion in the spec.
