import { defineConfig, globalIgnores } from "eslint/config";
import obsidianmd from "eslint-plugin-obsidianmd";
import globals from "globals";

export default defineConfig(
  globalIgnores([
    "node_modules",
    "dist",
    "coverage",
    "main.js",
    "versions.json",
    "package.json",
    "package-lock.json",
    "deploy-local.mjs",
    "rollup.config.mjs",
    // Test harness: headless unit tests import an esbuild-aliased `obsidian`
    // mock, and the e2e/unit runners are plain Node scripts.
    "tests",
    ".odh",
    "scripts",
  ]),
  {
    // Type information is what the recommended rules need. Keeping this behind
    // `files: ['src/**/*.ts']` leaves the recommended block linting files with
    // no program behind them, and the first typed rule crashes the run.
    languageOptions: {
      globals: {
        ...globals.browser,
      },
      parserOptions: {
        projectService: {
          allowDefaultProject: ["eslint.config.mts", "manifest.json"],
        },
        tsconfigRootDir: import.meta.dirname,
        extraFileExtensions: [".json"],
      },
    },
  },
  ...obsidianmd.configs.recommended,
  {
    rules: {
      "obsidianmd/ui/sentence-case": [
        "warn",
        // "readwise.io" is a product name inside a URL, not a sentence start.
        { brands: ["Readwise", "Obsidian", "readwise.io"] },
      ],
    },
  },
);
