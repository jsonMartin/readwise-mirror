import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { TFile } from 'obsidian';
import { DeduplicatingVaultWriter } from 'services/deduplicating-vault-writer';
import { Frontmatter } from 'services/frontmatter';
import type { FrontmatterManager } from 'services/frontmatter-manager';
import { DEFAULT_SETTINGS } from 'src/constants';
import type { BaseFile, ReadwiseDocument } from 'types/document';
import type { PluginContext } from 'types/plugin-context';
import type { PluginSettings } from 'types/settings';

type TestFile = TFile & {
  _data?: string;
  frontmatter?: Record<string, unknown>;
};

type MarkedDuplicate = {
  path: string;
  frontmatter: Frontmatter;
};

type Harness = {
  writer: DeduplicatingVaultWriter;
  logs: string[];
  createCalls: string[];
  processCalls: string[];
  frontmatterUpdates: string[];
  markedDuplicates: MarkedDuplicate[];
  trashed: string[];
  filesByPath: Map<string, TestFile>;
  trackedFiles: TestFile[];
  addFile: (file: TestFile, tracked?: boolean) => TestFile;
};

const EMPTY_BOOK_PATH = 'Readwise/Books/Empty Book.md';
const ORIGINAL_CONTENTS = '---\nuri: https://readwise.io/bookreview/1\n---\nold body';

function targetPath(title: string): string {
  return `Readwise/Books/${title}.md`;
}

function makeTFile(path: string): TestFile {
  const file = new TFile() as TestFile;
  const pathParts = path.split('/');
  const name = pathParts[pathParts.length - 1] ?? path;
  file.path = path;
  file.name = name;
  file.basename = name.replace(/\.md$/, '');
  file.extension = 'md';
  file._data = ORIGINAL_CONTENTS;
  file.frontmatter = { uri: 'https://readwise.io/bookreview/1' };

  const folders = path.split('/').slice(0, -1);
  let parent: unknown = null;
  for (let index = folders.length - 1; index >= 0; index--) {
    parent = { path: folders.slice(0, index + 1).join('/'), parent };
  }
  file.parent = parent as TFile['parent'];
  return file;
}

function makeDoc(overrides: Partial<ReadwiseDocument> = {}): ReadwiseDocument {
  const title = overrides.title ?? 'Empty Book';
  return {
    id: 1,
    readwise_url: 'https://readwise.io/bookreview/1',
    unique_url: 'https://readwise.io/bookreview/1',
    source_url: '',
    title,
    sanitized_title: title,
    author: [],
    authorStr: '',
    document_note: '',
    summary: '',
    category: 'books',
    num_highlights: 0,
    created: '2024-01-01',
    updated: '2024-01-02',
    cover_image_url: '',
    highlights: [],
    last_highlight_at: '',
    tags: '',
    highlight_tags: '',
    tags_nohash: '',
    hl_tags_nohash: '',
    ...overrides,
  };
}

function makeBaseFile(
  doc: ReadwiseDocument,
  primary: TFile | string = targetPath(doc.title),
  duplicates: TFile[] = [],
): BaseFile {
  return {
    type: 'base',
    basename: doc.title,
    doc,
    contents: `# ${doc.title}`,
    primary,
    duplicates,
    atoms: [],
  };
}

function formatLogValue(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value instanceof Error) return `${value.name}: ${value.message}`;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function makeHarness(settingOverrides: Partial<PluginSettings> = {}): Harness {
  const settings: PluginSettings = {
    ...DEFAULT_SETTINGS,
    baseFolderName: 'Readwise',
    trackFiles: true,
    trackingProperty: 'uri',
    updateFrontmatter: true,
    frontMatter: true,
    deleteDuplicates: false,
    atomicHighlights: false,
    ...settingOverrides,
  };
  const logs: string[] = [];
  const createCalls: string[] = [];
  const processCalls: string[] = [];
  const frontmatterUpdates: string[] = [];
  const markedDuplicates: MarkedDuplicate[] = [];
  const trashed: string[] = [];
  const filesByPath = new Map<string, TestFile>();
  const trackedFiles: TestFile[] = [];
  const capture = (...args: unknown[]) => {
    logs.push(args.map(formatLogValue).join(' '));
  };
  const logger = {
    debug: capture,
    info: capture,
    warn: capture,
    error: capture,
    group: capture,
    groupEnd: capture,
    time: capture,
    timeEnd: capture,
  };
  const addFile = (file: TestFile, tracked = true) => {
    filesByPath.set(file.path, file);
    if (tracked) trackedFiles.push(file);
    return file;
  };
  const fakeApp = {
    vault: {
      adapter: {
        exists: async (path: string) => filesByPath.has(path),
      },
      getMarkdownFiles: () => trackedFiles,
      getAbstractFileByPath: (path: string) => filesByPath.get(path) ?? null,
      getFileByPath: (path: string) => filesByPath.get(path) ?? null,
      create: async (path: string, data: string) => {
        createCalls.push(path);
        const file = makeTFile(path);
        file._data = data;
        addFile(file, false);
        return file;
      },
      process: async (file: TestFile, fn: (data: string) => string) => {
        const before = file._data ?? ORIGINAL_CONTENTS;
        file._data = fn(before);
        processCalls.push(file.path);
        return file._data;
      },
      createFolder: async () => {},
    },
    fileManager: {
      processFrontMatter: async (file: TestFile, cb: (frontmatter: Record<string, unknown>) => void) => {
        frontmatterUpdates.push(file.path);
        cb({});
      },
      trashFile: async (file: TestFile) => {
        trashed.push(file.path);
      },
      renameFile: async () => {},
    },
    metadataCache: {
      getFileCache: (file: TestFile) => ({ frontmatter: file.frontmatter ?? {} }),
      fileToLinktext: () => 'link',
    },
  };
  const ctx = {
    settings,
    logger,
    setStatusBarText: () => {},
    notice: () => {},
    app: fakeApp,
  } as unknown as PluginContext;
  const frontmatterManager = {
    getFrontmatter: (file: BaseFile) => new Frontmatter({ title: file.doc.title }),
    writeUpdatedFrontmatter: async (file: TFile, frontmatter: Frontmatter) => {
      markedDuplicates.push({ path: file.path, frontmatter });
    },
    filterProtectedFrontmatter: (frontmatter: Frontmatter) => frontmatter,
  } as unknown as FrontmatterManager;

  return {
    writer: new DeduplicatingVaultWriter(ctx, frontmatterManager),
    logs,
    createCalls,
    processCalls,
    frontmatterUpdates,
    markedDuplicates,
    trashed,
    filesByPath,
    trackedFiles,
    addFile,
  };
}

function assertSkipLogged(logs: string[], title: string): void {
  assert.ok(
    logs.some((line) => /skip/i.test(line) && line.includes(title)),
    `expected a skip log naming ${title}`,
  );
}

test('SC1/KT1 skips creating and logs a new empty tracked book', async () => {
  const harness = makeHarness();

  await harness.writer.process([makeBaseFile(makeDoc())]);

  assert.deepEqual(harness.createCalls, []);
  assertSkipLogged(harness.logs, 'Empty Book');
});

test('SC2/KT2 updates an existing tracked note for an empty book', async () => {
  const harness = makeHarness();
  const primary = harness.addFile(makeTFile(EMPTY_BOOK_PATH));

  await harness.writer.process([makeBaseFile(makeDoc(), primary)]);

  assert.deepEqual(harness.frontmatterUpdates, [EMPTY_BOOK_PATH]);
  assert.deepEqual(harness.processCalls, [EMPTY_BOOK_PATH]);
  assert.deepEqual(harness.createCalls, []);
  assert.equal(primary._data, '---\nuri: https://readwise.io/bookreview/1\n---\n# Empty Book');
});

test('SC3/KT3 overwrites an existing path for an empty untracked book', async () => {
  const harness = makeHarness({ trackFiles: false });
  const existing = harness.addFile(makeTFile(EMPTY_BOOK_PATH), false);

  await harness.writer.process([makeBaseFile(makeDoc())]);

  assert.deepEqual(harness.processCalls, [EMPTY_BOOK_PATH]);
  assert.deepEqual(harness.createCalls, []);
  assert.equal(existing._data, '---\nuri: https://readwise.io/bookreview/1\n---\n# Empty Book');
});

test('SC4/KT4 skips an empty book when an unrelated note occupies its path', async () => {
  const harness = makeHarness();
  const title = 'Colliding Empty Book';
  const unrelated = makeTFile(targetPath(title));
  unrelated.frontmatter = { uri: 'https://example.com/unrelated' };
  harness.addFile(unrelated);

  await harness.writer.process([makeBaseFile(makeDoc({ title }))]);

  assert.deepEqual(harness.createCalls, []);
  assertSkipLogged(harness.logs, title);
});

test('SC5/KT5a creates a missing note for a non-empty book', async () => {
  const harness = makeHarness();
  const title = 'NonEmpty New Book';

  await harness.writer.process([makeBaseFile(makeDoc({ title, num_highlights: 1 }))]);

  assert.deepEqual(harness.createCalls, ['Readwise/Books/NonEmpty New Book.md']);
  assert.deepEqual(harness.frontmatterUpdates, ['Readwise/Books/NonEmpty New Book.md']);
});

test('SC5/KT5b updates an existing tracked note for a non-empty book', async () => {
  const harness = makeHarness();
  const title = 'NonEmpty Existing Book';
  const primary = harness.addFile(makeTFile(targetPath(title)));

  await harness.writer.process([makeBaseFile(makeDoc({ title, num_highlights: 1 }), primary)]);

  assert.deepEqual(harness.frontmatterUpdates, [targetPath(title)]);
  assert.deepEqual(harness.processCalls, [targetPath(title)]);
  assert.deepEqual(harness.createCalls, []);
});

test('SC6/KT6a creates neither parent nor atom for a new empty atomic book', async () => {
  const harness = makeHarness({ atomicHighlights: true });

  await harness.writer.process([makeBaseFile(makeDoc({ title: 'Atomic Empty Book' }))]);

  assert.deepEqual(harness.createCalls, []);
  assert.deepEqual(harness.processCalls, []);
});

test('SC6/KT6b updates an existing empty atomic parent without creating atoms', async () => {
  const harness = makeHarness({ atomicHighlights: true });
  const title = 'Existing Atomic Empty Book';
  const primary = harness.addFile(makeTFile(targetPath(title)));

  await harness.writer.process([makeBaseFile(makeDoc({ title }), primary)]);

  assert.deepEqual(harness.frontmatterUpdates, [targetPath(title)]);
  assert.deepEqual(harness.processCalls, [targetPath(title)]);
  assert.deepEqual(harness.createCalls, []);
});

test('SC7/KT7a updates an empty primary and marks its duplicate', async () => {
  const harness = makeHarness({ deleteDuplicates: false });
  const primary = harness.addFile(makeTFile(EMPTY_BOOK_PATH));
  const duplicate = harness.addFile(makeTFile('Readwise/Books/Empty Book duplicate.md'));

  await harness.writer.process([makeBaseFile(makeDoc(), primary, [duplicate])]);

  assert.deepEqual(harness.frontmatterUpdates, [EMPTY_BOOK_PATH]);
  assert.deepEqual(harness.processCalls, [EMPTY_BOOK_PATH]);
  assert.equal(harness.markedDuplicates.length, 1);
  assert.equal(harness.markedDuplicates[0].path, duplicate.path);
  assert.equal(harness.markedDuplicates[0].frontmatter.get('duplicate'), true);
  assert.deepEqual(harness.createCalls, []);
});

test('SC7/KT7b updates an empty primary and trashes its duplicate when configured', async () => {
  const harness = makeHarness({ deleteDuplicates: true });
  const primary = harness.addFile(makeTFile(EMPTY_BOOK_PATH));
  const duplicate = harness.addFile(makeTFile('Readwise/Books/Empty Book duplicate.md'));

  await harness.writer.process([makeBaseFile(makeDoc(), primary, [duplicate])]);

  assert.deepEqual(harness.frontmatterUpdates, [EMPTY_BOOK_PATH]);
  assert.deepEqual(harness.processCalls, [EMPTY_BOOK_PATH]);
  assert.deepEqual(harness.trashed, [duplicate.path]);
  assert.deepEqual(harness.markedDuplicates, []);
  assert.deepEqual(harness.createCalls, []);
});

test('SC8/KT8 creates only non-empty new books in a mixed library', async () => {
  const harness = makeHarness();
  const skippedTitle = 'Skipped Empty Book';
  const createdTitle = 'Created Book';
  const existingTitle = 'Existing Empty Book';
  const existing = harness.addFile(makeTFile(targetPath(existingTitle)));
  const readwiseFiles = [
    makeBaseFile(makeDoc({ title: skippedTitle, readwise_url: 'https://readwise.io/bookreview/101' })),
    makeBaseFile(
      makeDoc({ title: createdTitle, num_highlights: 1, readwise_url: 'https://readwise.io/bookreview/102' }),
    ),
    makeBaseFile(
      makeDoc({ title: existingTitle, readwise_url: 'https://readwise.io/bookreview/103' }),
      existing,
    ),
  ];

  await harness.writer.process(readwiseFiles);

  assert.deepEqual(harness.createCalls, ['Readwise/Books/Created Book.md']);
  assert.ok(harness.frontmatterUpdates.includes(targetPath(existingTitle)));
  assert.ok(harness.processCalls.includes(targetPath(existingTitle)));
  assertSkipLogged(harness.logs, skippedTitle);
});
