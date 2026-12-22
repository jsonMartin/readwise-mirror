import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { TFile, TFolder } from 'obsidian';
import { DEFAULT_SETTINGS } from 'src/constants';
import type { PluginContext } from 'types/plugin-context';
import { isFileInFolder, isFolderInReadwiseLibrary, normalizeFilename } from 'utils/file-utils';

function fileAt(path: string): TFile {
  const file = new TFile();
  file.path = path;
  return file;
}

function folderAt(path: string): TFolder {
  const folder = new TFolder();
  folder.path = path;
  return folder;
}

function contextWithBaseFolder(baseFolderName: string): PluginContext {
  return { settings: { baseFolderName } } as unknown as PluginContext;
}

test('SC5/KT5 substitutes colons, removes hashes, and collapses whitespace', () => {
  const settings = { ...DEFAULT_SETTINGS, useSlugify: false, colonSubstitute: '-' };

  const result = normalizeFilename('  My: #Book   Title  ', settings);

  assert.equal(result, 'My- Book Title');
});

test('SC5/KT5 honours the configured slugify separator', () => {
  const settings = {
    ...DEFAULT_SETTINGS,
    useSlugify: true,
    slugifySeparator: '_',
    slugifyLowercase: true,
  };

  const result = normalizeFilename('My Great Book', settings);

  assert.equal(result, 'my_great_book');
});

test('SC5/KT5 preserves case when slugifyLowercase is disabled', () => {
  const settings = {
    ...DEFAULT_SETTINGS,
    useSlugify: true,
    slugifySeparator: '-',
    slugifyLowercase: false,
  };

  const result = normalizeFilename('My Great Book', settings);

  assert.equal(result, 'My-Great-Book');
});

test('SC5/KT5 applies the colon substitute before slugifying', () => {
  const settings = {
    ...DEFAULT_SETTINGS,
    useSlugify: true,
    colonSubstitute: ' and ',
    slugifySeparator: '-',
    slugifyLowercase: true,
  };

  const result = normalizeFilename('Salt:Fat', settings);

  assert.equal(result, 'salt-and-fat');
});

test('SC5/KT5 recognizes files in a folder and its subfolders', () => {
  const folder = folderAt('Readwise/Books');

  assert.equal(isFileInFolder(fileAt('Readwise/Books/Book.md'), folder), true);
  assert.equal(isFileInFolder(fileAt('Readwise/Books/Archive/Book.md'), folder), true);
});

test('SC5/KT5 respects the folder boundary for similarly prefixed paths', () => {
  const folder = folderAt('Readwise/Books');

  assert.equal(isFileInFolder(fileAt('Readwise/Bookshelf/Book.md'), folder), false);
  assert.equal(isFileInFolder(fileAt('Readwise/Books'), folder), false);
});

test('SC5/KT5 recognizes the Readwise base folder and its descendants', () => {
  const ctx = contextWithBaseFolder(' Readwise/Library ');

  assert.equal(isFolderInReadwiseLibrary(folderAt('Readwise/Library'), ctx), true);
  assert.equal(isFolderInReadwiseLibrary(folderAt('Readwise/Library/Books'), ctx), true);
});

test('SC5/KT5 rejects sibling prefixes and an empty Readwise base folder', () => {
  const ctx = contextWithBaseFolder('Readwise');
  const emptyCtx = contextWithBaseFolder('   ');

  assert.equal(isFolderInReadwiseLibrary(folderAt('Readwise-archive'), ctx), false);
  assert.equal(isFolderInReadwiseLibrary(folderAt('Readwise'), emptyCtx), false);
});
