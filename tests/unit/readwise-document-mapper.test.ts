import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { buildReadwiseDocument, collectHighlightTags, parseAuthors } from 'services/readwise-document-mapper';
import type { Export, Highlight } from 'types/library';

const defaultSettings = {
  highlightSortByLocation: true,
  highlightSortOldestToNewest: true,
  highlightDiscard: false,
  syncNotesOnly: false,
};

function makeHighlight(overrides: Partial<Highlight> = {}): Highlight {
  return {
    id: 1,
    is_deleted: false,
    text: 'Highlight text',
    note: 'A note',
    location: 10,
    location_type: 'page',
    highlighted_at: '2024-01-02T03:04:05Z',
    created_at: '2024-01-01T03:04:05Z',
    updated_at: '2024-01-03T03:04:05Z',
    url: null,
    readwise_url: 'https://readwise.io/open/1',
    color: 'yellow',
    book_id: 1,
    tags: [],
    is_favorite: false,
    is_discard: false,
    ...overrides,
  };
}

function makeBook(overrides: Partial<Export> = {}): Export {
  return {
    user_book_id: 1,
    is_deleted: false,
    title: 'Book',
    author: 'Author',
    readable_title: 'Book',
    source: 'kindle',
    cover_image_url: 'https://example.com/SL200.jpg',
    unique_url: 'unique',
    book_tags: [],
    category: 'books',
    document_note: '',
    summary: '',
    readwise_url: 'https://readwise.io/bookreview/1',
    source_url: 'https://example.com/book',
    asin: 'B000TEST',
    highlights: [],
    ...overrides,
  };
}

function build(book: Export) {
  return buildReadwiseDocument(book, { basename: 'Book', settings: defaultSettings });
}

test('SC4/KT4 counts only highlights retained by the filters', () => {
  const kept = makeHighlight({ id: 1 });
  const deleted = makeHighlight({ id: 2, is_deleted: true });
  const discarded = makeHighlight({ id: 3, is_discard: true });
  const book = makeBook({ highlights: [kept, deleted, discarded] });

  const result = buildReadwiseDocument(book, {
    basename: 'Book',
    settings: { ...defaultSettings, highlightDiscard: true },
  });

  assert.equal(result.num_highlights, 1);
});

test('SC4/KT4 derives last_highlight_at from the filtered highlights', () => {
  const kept = makeHighlight({ id: 1, highlighted_at: '2024-01-02T03:04:05Z' });
  const deleted = makeHighlight({ id: 2, is_deleted: true, highlighted_at: '2024-05-06T03:04:05Z' });

  const result = build(makeBook({ highlights: [kept, deleted] }));

  assert.equal(result.last_highlight_at, '2024-01-02');
});

test('SC4/KT4 brackets a single author', () => {
  const result = build(makeBook({ author: 'Jane Doe' }));

  assert.equal(result.authorStr, '[[Jane Doe]]');
});

test('SC4/KT4 brackets each of multiple authors', () => {
  const result = build(makeBook({ author: 'Jane Doe and John Smith' }));

  assert.equal(result.authorStr, '[[Jane Doe]], [[John Smith]]');
});

test('SC4/KT4 upgrades horizontal and vertical cover image sizes', () => {
  const horizontal = build(makeBook({ cover_image_url: 'https://example.com/SL200.jpg' }));
  const vertical = build(makeBook({ cover_image_url: 'https://example.com/SY160.jpg' }));

  assert.equal(horizontal.cover_image_url, 'https://example.com/SL500.jpg');
  assert.equal(vertical.cover_image_url, 'https://example.com/SY500.jpg');
});

test('SC4/KT4 formats book tags with hashes', () => {
  const result = build(makeBook({ book_tags: [{ id: 1, name: 'deep work' }, { id: 2, name: 'reading' }] }));

  assert.equal(result.tags, '#deep-work, #reading');
});

test('SC4/KT4 formats book tags without hashes and with quotes', () => {
  const result = build(makeBook({ book_tags: [{ id: 1, name: 'deep work' }, { id: 2, name: 'reading' }] }));

  assert.equal(result.tags_nohash, "'deep-work', 'reading'");
});

test('SC4/KT4 splits authors on commas and and', () => {
  const result = parseAuthors('Jane Doe, John Smith and Mary Major, and Alan Author');

  assert.deepEqual(result, ['Jane Doe', 'John Smith', 'Mary Major', 'Alan Author']);
});

test('SC4/KT4 returns no authors for an empty author string', () => {
  const result = parseAuthors('   ');

  assert.deepEqual(result, []);
});

test('SC4/KT4 collects tags in sorted highlight order', () => {
  const later = makeHighlight({ id: 1, location: 20, tags: [{ id: 1, name: 'later' }] });
  const earlier = makeHighlight({ id: 2, location: 10, tags: [{ id: 2, name: 'earlier' }] });

  const result = collectHighlightTags([later, earlier], defaultSettings);

  assert.deepEqual(result.map((tag) => tag.name), ['earlier', 'later']);
});

test('SC4/KT4 collects highlight tags only from filtered highlights', () => {
  const kept = makeHighlight({ id: 1, tags: [{ id: 1, name: 'kept' }] });
  const deleted = makeHighlight({ id: 2, is_deleted: true, tags: [{ id: 2, name: 'deleted' }] });

  const result = build(makeBook({ highlights: [kept, deleted] }));

  assert.equal(result.highlight_tags, '#kept');
  assert.equal(result.hl_tags_nohash, "'kept'");
});
