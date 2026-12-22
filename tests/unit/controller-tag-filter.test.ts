import { strict as assert } from 'node:assert';
import { afterEach, test } from 'node:test';
import type { TFile, TFolder } from 'obsidian';
import { Controller } from 'services/controller';
import { DEFAULT_SETTINGS } from 'src/constants';
import type ReadwiseMirror from 'main';
import type { Export, Library } from 'types/library';
import type { PluginContext } from 'types/plugin-context';
import type { TTrackedFile } from 'types/readwise-note';
import type { PluginSettings } from 'types/settings';

function makeBook(id: number, tagName: string, title = `Book ${id}`): Export {
  return {
    user_book_id: id,
    is_deleted: false,
    title,
    author: 'Author',
    readable_title: title,
    source: 'kindle',
    cover_image_url: 'https://example.com/cover.jpg',
    unique_url: `unique-${id}`,
    book_tags: [{ id: 1, name: tagName }],
    category: 'books',
    document_note: '',
    summary: '',
    readwise_url: `https://readwise.io/bookreview/${id}`,
    source_url: `https://example.com/book-${id}`,
    asin: null,
    highlights: [],
  };
}

function makeLibrary(books: Export[]): Library {
  return {
    categories: new Set(books.map((book) => book.category)),
    books: Object.fromEntries(books.map((book) => [book.user_book_id.toString(), book])),
    highlightCount: books.reduce((count, book) => count + book.highlights.length, 0),
  };
}

function bookIds(library: Library | undefined): string[] {
  return library ? Object.keys(library.books) : [];
}

function stringifyLogValue(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value instanceof Error) return value.stack ?? value.message;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

class FakeApi {
  updates = makeLibrary([]);
  singleBook = makeLibrary([]);
  multipleBooks = makeLibrary([]);
  readonly singleBookIds: number[] = [];
  readonly multipleBookIds: number[][] = [];

  constructor(public fullLibrary: Library) {}

  async validateToken(): Promise<boolean> {
    return true;
  }

  async downloadFullLibrary(): Promise<Library> {
    return this.fullLibrary;
  }

  async downloadUpdates(): Promise<Library> {
    return this.updates;
  }

  async downloadSingleBook(id: number): Promise<Library> {
    this.singleBookIds.push(id);
    return this.singleBook;
  }

  async downloadMultipleBooks(ids: number[]): Promise<Library> {
    this.multipleBookIds.push([...ids]);
    return this.multipleBooks;
  }
}

type FakeFile = TFile & { frontmatter?: Record<string, unknown> };

interface HarnessOptions {
  settings?: Partial<PluginSettings>;
  library?: Library;
  files?: FakeFile[];
}

function createHarness(options: HarnessOptions = {}) {
  const settings: PluginSettings = {
    ...DEFAULT_SETTINGS,
    apiToken: 'test-token',
    baseFolderName: 'Readwise',
    filterNotesByTag: true,
    filteredTags: ['foo'],
    syncNotifications: true,
    logFile: true,
    lastUpdated: null,
    trackFiles: true,
    trackAcrossVault: false,
    trackingProperty: 'uri',
    ...options.settings,
  };
  const writtenLibraries: Library[] = [];
  const loggedLibraries: Library[] = [];
  const frontmatterLibraries: Library[] = [];
  const plugin = {
    async writeLibraryToMarkdown(library: Library): Promise<void> {
      writtenLibraries.push(library);
    },
    async writeLogToMarkdown(library: Library): Promise<void> {
      loggedLibraries.push(library);
    },
    async processFrontmatterUpdatesInLibrary(library: Library): Promise<void> {
      frontmatterLibraries.push(library);
    },
  };
  const fakeApi = new FakeApi(options.library ?? makeLibrary([]));
  const notices: string[] = [];
  const loggerCalls: string[] = [];
  const statusBarTexts: string[] = [];
  const trashedFiles: unknown[] = [];
  const captureLog = (level: string, args: unknown[]): undefined => {
    loggerCalls.push(`${level}: ${args.map(stringifyLogValue).join(' ')}`);
    return undefined;
  };
  const logger = {
    debug: (...args: unknown[]) => captureLog('debug', args),
    info: (...args: unknown[]) => captureLog('info', args),
    warn: (...args: unknown[]) => captureLog('warn', args),
    error: (...args: unknown[]) => captureLog('error', args),
    group: (...args: unknown[]) => captureLog('group', args),
    groupEnd: (...args: unknown[]) => captureLog('groupEnd', args),
    time: (...args: unknown[]) => captureLog('time', args),
    timeEnd: (...args: unknown[]) => captureLog('timeEnd', args),
  };
  const files = options.files ?? [];
  const ctx = {
    settings,
    syncLock: {
      isAcquired: () => false,
      acquire: async () => {},
      release: () => {},
    },
    logger,
    notice: (message: string) => {
      notices.push(message);
    },
    setStatusBarText: (message: string) => {
      statusBarTexts.push(message);
    },
    saveAndApplySettings: async () => {},
    app: {
      vault: {
        getFiles: () => files,
      },
      metadataCache: {
        getFileCache: (file: FakeFile) => ({ frontmatter: file.frontmatter ?? {} }),
      },
      fileManager: {
        trashFile: async (file: unknown) => {
          trashedFiles.push(file);
        },
      },
    },
  };

  const controller = new Controller(plugin as unknown as ReadwiseMirror, ctx as unknown as PluginContext);
  (Controller as unknown as { instance: Controller }).instance = controller;
  (controller as unknown as { api: FakeApi }).api = fakeApi;

  return {
    controller,
    fakeApi,
    settings,
    notices,
    loggerCalls,
    statusBarTexts,
    trashedFiles,
    writtenLibraries,
    loggedLibraries,
    frontmatterLibraries,
  };
}

function makeTrackedFile(id: number, folder: TFolder): FakeFile {
  return {
    path: `Readwise/book-${id}.md`,
    name: `book-${id}.md`,
    basename: `book-${id}`,
    extension: 'md',
    parent: folder,
    frontmatter: { uri: `https://readwise.io/bookreview/${id}` },
  } as unknown as FakeFile;
}

afterEach(() => {
  (Controller as unknown as { instance: Controller | undefined }).instance = undefined;
});

test('SC3/KT3 updateAllFrontmatter keeps every book and omits the filter suffix when disabled', async () => {
  const harness = createHarness({
    settings: { filterNotesByTag: false, filteredTags: ['foo'] },
    library: makeLibrary([makeBook(1, 'foo'), makeBook(2, 'bar')]),
  });

  await harness.controller.updateAllFrontmatter();

  assert.equal(harness.frontmatterLibraries.length, 1);
  assert.deepEqual(bookIds(harness.frontmatterLibraries[0]), ['1', '2']);
  assert.equal(
    harness.notices.some((message) => message.includes('(filtered by tags')),
    false,
    `unexpected filter notice: ${harness.notices.join(' | ')}`
  );
});

test('SC4/KT4 sync writes only matching books and never trashes excluded notes', async () => {
  const harness = createHarness({ library: makeLibrary([makeBook(1, 'foo'), makeBook(2, 'bar')]) });

  await harness.controller.sync();

  assert.equal(harness.trashedFiles.length, 0, 'filtered-out notes must never be trashed');
  assert.equal(harness.writtenLibraries.length, 1);
  assert.deepEqual(bookIds(harness.writtenLibraries[0]), ['1']);
});

test('SC5/KT5 sync notice reports the exclusion count and tags, and the log receives filtered books', async () => {
  const harness = createHarness({ library: makeLibrary([makeBook(1, 'foo'), makeBook(2, 'bar')]) });

  await harness.controller.sync();

  assert.ok(
    harness.notices.some((message) => message.includes('1') && harness.settings.filteredTags.every((tag) => message.includes(tag))),
    `expected an exclusion notice with count and tags; got: ${harness.notices.join(' | ')}`
  );
  assert.equal(harness.loggedLibraries.length, 1);
  assert.deepEqual(bookIds(harness.loggedLibraries[0]), ['1']);
});

test('SC5/KT5 sync logs exclusions with count and tags when notifications are disabled', async () => {
  const harness = createHarness({
    settings: { syncNotifications: false },
    library: makeLibrary([makeBook(1, 'foo'), makeBook(2, 'bar')]),
  });

  await harness.controller.sync();

  assert.ok(
    harness.loggerCalls.some(
      (message) => message.includes('1') && harness.settings.filteredTags.every((tag) => message.includes(tag))
    ),
    `expected an exclusion log with count and tags; got: ${harness.loggerCalls.join(' | ')}`
  );
  assert.equal(
    harness.notices.some((message) => /excluded|skipped|filtered/i.test(message)),
    false,
    'syncNotifications=false must suppress the exclusion notice'
  );
});

test('SC6/KT6 updateAllFrontmatter processes only matches and reports the filtered count and tags', async () => {
  const harness = createHarness({ library: makeLibrary([makeBook(1, 'foo'), makeBook(2, 'bar')]) });

  await harness.controller.updateAllFrontmatter();

  assert.equal(harness.frontmatterLibraries.length, 1);
  assert.deepEqual(bookIds(harness.frontmatterLibraries[0]), ['1']);
  assert.ok(
    harness.notices.some((message) => /Updated 1 notes/.test(message) && message.includes('(filtered by tags: foo)')),
    `expected a filtered count notice; got: ${harness.notices.join(' | ')}`
  );
});

test('SC7/KT7 updateSingleNote skips a non-match with a filter notice and still updates a match', async () => {
  const nonMatching = createHarness();
  nonMatching.fakeApi.singleBook = makeLibrary([makeBook(7, 'bar')]);
  const trackedFile = { readwiseId: 7, isUpdatable: true } as TTrackedFile;

  await nonMatching.controller.updateSingleNote(trackedFile);

  assert.equal(nonMatching.writtenLibraries.length, 0, 'a non-matching book must not be written');
  assert.ok(
    nonMatching.notices.some(
      (message) => /filter/i.test(message) && nonMatching.settings.filteredTags.every((tag) => message.includes(tag))
    ),
    `expected a filter notice naming configured tags; got: ${nonMatching.notices.join(' | ')}`
  );

  const matching = createHarness();
  matching.fakeApi.singleBook = makeLibrary([makeBook(7, 'foo')]);

  await matching.controller.updateSingleNote(trackedFile);

  assert.equal(matching.writtenLibraries.length, 1);
  assert.deepEqual(bookIds(matching.writtenLibraries[0]), ['7']);
});

test('SC8/KT8 syncFolder writes only matching books and logs skipped book titles', async () => {
  const folder = { path: 'Readwise', name: 'Readwise' } as TFolder;
  const files = [makeTrackedFile(1, folder), makeTrackedFile(2, folder)];
  const harness = createHarness({ files });
  harness.fakeApi.multipleBooks = makeLibrary([makeBook(1, 'foo'), makeBook(2, 'bar', 'Skipped Book')]);

  await harness.controller.syncFolder(folder);

  assert.deepEqual(harness.fakeApi.multipleBookIds, [[1, 2]]);
  assert.equal(harness.writtenLibraries.length, 1);
  assert.deepEqual(bookIds(harness.writtenLibraries[0]), ['1']);
  assert.ok(
    harness.loggerCalls.some((message) => message.includes('Skipped Book')),
    `expected skipped book title in logger; got: ${harness.loggerCalls.join(' | ')}`
  );
});
