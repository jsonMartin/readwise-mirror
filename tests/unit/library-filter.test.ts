import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { filterLibraryByTags } from 'services/library-filter';
import type { Export, Highlight, Library, Tag } from 'types/library';

function makeHighlight(id: number, tags: Tag[] = []): Highlight {
  return {
    id,
    is_deleted: false,
    text: `Highlight ${id}`,
    note: '',
    location: id,
    location_type: 'page',
    highlighted_at: '2024-01-02T03:04:05Z',
    created_at: '2024-01-01T03:04:05Z',
    updated_at: '2024-01-03T03:04:05Z',
    url: null,
    readwise_url: `https://readwise.io/open/${id}`,
    color: 'yellow',
    book_id: 1,
    tags,
    is_favorite: false,
    is_discard: false,
  };
}

function makeBook(
  id: number,
  tags: string[] = [],
  options: { category?: string; highlights?: Highlight[] } = {}
): Export {
  return {
    user_book_id: id,
    is_deleted: false,
    title: `Book ${id}`,
    author: 'Author',
    readable_title: `Book ${id}`,
    source: 'kindle',
    cover_image_url: 'https://example.com/cover.jpg',
    unique_url: `unique-${id}`,
    book_tags: tags.map((name, index) => ({ id: index + 1, name })),
    category: options.category ?? 'books',
    document_note: '',
    summary: '',
    readwise_url: `https://readwise.io/bookreview/${id}`,
    source_url: `https://example.com/book-${id}`,
    asin: null,
    highlights: options.highlights ?? [],
  };
}

function makeLibrary(books: Export[]): Library {
  return {
    categories: new Set(books.map((book) => book.category)),
    books: Object.fromEntries(books.map((book) => [book.user_book_id.toString(), book])),
    highlightCount: books.reduce((count, book) => count + book.highlights.length, 0),
  };
}

function bookIds(library: Library): string[] {
  return Object.keys(library.books);
}

function jsonWithSets(library: Library): string {
  return JSON.stringify(library, (_key, value: unknown) => (value instanceof Set ? [...value] : value));
}

test('SC1/KT1 keeps only case-insensitive document-tag matches', () => {
  const library = makeLibrary([
    makeBook(1, ['foo']),
    makeBook(2, ['FOO']),
    makeBook(3, ['#foo']),
    makeBook(4, ['testing']),
    makeBook(5, ['>>testing']),
    makeBook(6),
  ]);

  const result = filterLibraryByTags(library, { filterNotesByTag: true, filteredTags: ['foo'] });

  assert.deepEqual(bookIds(result), ['1', '2', '3']);
  assert.equal(result.books['4'], undefined, "'foo' must not match 'testing'");
  assert.equal(result.books['5'], undefined, "'foo' must not match '>>testing'");
  assert.equal(result.books['6'], undefined, 'untagged books must not survive');
});

test('SC1/KT1 uses exact matching rather than substring matching', () => {
  const library = makeLibrary([makeBook(1, ['testing']), makeBook(2, ['test'])]);

  const result = filterLibraryByTags(library, { filterNotesByTag: true, filteredTags: ['test'] });

  assert.deepEqual(bookIds(result), ['2']);
  assert.equal(result.books['1'], undefined, "'test' must not match 'testing'");
});

test('SC1/KT1 matches literal punctuation and trims book-tag whitespace', () => {
  const library = makeLibrary([makeBook(1, [' >>testing ']), makeBook(2, ['testing'])]);

  const result = filterLibraryByTags(library, { filterNotesByTag: true, filteredTags: [' >>testing '] });

  assert.deepEqual(bookIds(result), ['1']);
  assert.equal(result.books['2'], undefined, "'>>testing' must match only its literal tag");
});

test('SC1/KT1 strips exactly one leading hash from either side', () => {
  const plainBook = makeLibrary([makeBook(1, ['foo'])]);
  const hashedBook = makeLibrary([makeBook(1, ['#foo'])]);
  const doubleHashedBook = makeLibrary([makeBook(1, ['##foo'])]);

  assert.deepEqual(
    bookIds(filterLibraryByTags(plainBook, { filterNotesByTag: true, filteredTags: ['#foo'] })),
    ['1'],
    "configured '#foo' must match book tag 'foo'"
  );
  assert.deepEqual(
    bookIds(filterLibraryByTags(hashedBook, { filterNotesByTag: true, filteredTags: ['foo'] })),
    ['1'],
    "book tag '#foo' must match configured 'foo'"
  );
  assert.deepEqual(
    bookIds(filterLibraryByTags(doubleHashedBook, { filterNotesByTag: true, filteredTags: ['#foo'] })),
    [],
    'only one leading hash may be stripped'
  );
});

test('SC2/KT2 leaves every book and aggregate unchanged when no tags are configured', () => {
  const library = makeLibrary([
    makeBook(1, ['foo'], { highlights: [makeHighlight(1), makeHighlight(2)] }),
    makeBook(2, ['bar'], { category: 'articles', highlights: [makeHighlight(3)] }),
    makeBook(3),
  ]);

  const result = filterLibraryByTags(library, { filterNotesByTag: true, filteredTags: [] });

  assert.deepEqual(bookIds(result), ['1', '2', '3']);
  assert.deepEqual(result.categories, new Set(['books', 'articles']));
  assert.equal(result.highlightCount, 3);
});

test('SC3/KT3 leaves every book in the library when filtering is disabled', () => {
  const library = makeLibrary([makeBook(1, ['foo']), makeBook(2, ['bar']), makeBook(3)]);

  const result = filterLibraryByTags(library, { filterNotesByTag: false, filteredTags: ['foo'] });

  assert.deepEqual(bookIds(result), ['1', '2', '3']);
});

test('SC9/KT9 excludes highlight-only tags and clears their aggregates', () => {
  const library = makeLibrary([
    makeBook(1, [], {
      highlights: [makeHighlight(1, [{ id: 1, name: 'foo' }]), makeHighlight(2)],
    }),
  ]);

  const result = filterLibraryByTags(library, { filterNotesByTag: true, filteredTags: ['foo'] });

  assert.deepEqual(result.books, {});
  assert.deepEqual(result.categories, new Set());
  assert.equal(result.highlightCount, 0);
});

test('SC10/KT10 does not mutate its input and recomputes aggregates for surviving books', () => {
  const library = makeLibrary([
    makeBook(1, ['foo'], { highlights: [makeHighlight(1), makeHighlight(2)] }),
    makeBook(2, ['bar'], {
      category: 'articles',
      highlights: [makeHighlight(3), makeHighlight(4), makeHighlight(5)],
    }),
    makeBook(3, ['FOO'], { highlights: [makeHighlight(6)] }),
  ]);
  const snapshot = structuredClone(library);
  const jsonSnapshot = jsonWithSets(library);

  const result = filterLibraryByTags(library, { filterNotesByTag: true, filteredTags: ['foo'] });

  assert.deepEqual(library, snapshot);
  assert.equal(jsonWithSets(library), jsonSnapshot);
  assert.notEqual(result, library);
  assert.deepEqual(bookIds(result), ['1', '3']);
  assert.deepEqual(result.categories, new Set(['books']));
  assert.equal(result.highlightCount, 3);
});
