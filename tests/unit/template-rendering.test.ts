import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { ReadwiseEnvironment } from 'services/readwise-environment';
import {
  filterHighlights,
  formatDate,
  formatHighlight,
  formatTags,
  renderFrontmatterTemplate,
  sortHighlights,
} from 'services/template-rendering';
import type { ReadwiseDocument } from 'types/document';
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

function makeMetadata(): ReadwiseDocument {
  return {
    id: 1,
    readwise_url: 'https://readwise.io/bookreview/1',
    unique_url: 'unique',
    source_url: 'https://example.com/book',
    title: 'A: Title',
    sanitized_title: 'A - Title',
    author: ['Jane Doe'],
    authorStr: '[[Jane Doe]]',
    document_note: '',
    summary: '',
    category: 'books',
    num_highlights: 1,
    created: '2024-01-01',
    updated: '2024-01-03',
    cover_image_url: 'https://example.com/SL500.jpg',
    highlights: [],
    last_highlight_at: '2024-01-02',
    tags: '',
    highlight_tags: '',
    tags_nohash: '',
    hl_tags_nohash: '',
  };
}

test('SC3/KT3 formats dates as YYYY-MM-DD', () => {
  const result = formatDate('2024-06-07T08:09:10Z');

  assert.equal(result, '2024-06-07');
});

test('SC3/KT3 deduplicates and hyphenates tags', () => {
  const result = formatTags([
    { id: 1, name: 'deep work' },
    { id: 2, name: 'deep work' },
    { id: 3, name: 'to read' },
  ]);

  assert.equal(result, '#deep-work, #to-read');
});

test('SC3/KT3 always filters deleted highlights', () => {
  const kept = makeHighlight({ id: 1 });
  const deleted = makeHighlight({ id: 2, is_deleted: true });

  const result = filterHighlights([kept, deleted], defaultSettings);

  assert.deepEqual(result, [kept]);
});

test('SC3/KT3 filters discarded highlights when enabled', () => {
  const kept = makeHighlight({ id: 1 });
  const discarded = makeHighlight({ id: 2, is_discard: true });

  const result = filterHighlights([kept, discarded], { ...defaultSettings, highlightDiscard: true });

  assert.deepEqual(result, [kept]);
});

test('SC3/KT3 retains discarded highlights when disabled', () => {
  const discarded = makeHighlight({ is_discard: true });

  const result = filterHighlights([discarded], defaultSettings);

  assert.deepEqual(result, [discarded]);
});

test('SC3/KT3 filters note-less highlights in notes-only mode', () => {
  const withNote = makeHighlight({ id: 1, note: 'Remember this' });
  const withoutNote = makeHighlight({ id: 2, note: '' });

  const result = filterHighlights([withNote, withoutNote], { ...defaultSettings, syncNotesOnly: true });

  assert.deepEqual(result, [withNote]);
});

test('SC3/KT3 retains note-less highlights outside notes-only mode', () => {
  const withoutNote = makeHighlight({ note: '' });

  const result = filterHighlights([withoutNote], defaultSettings);

  assert.deepEqual(result, [withoutNote]);
});

test('SC3/KT3 sorts locations from lowest to highest', () => {
  const high = makeHighlight({ id: 1, location: 30 });
  const low = makeHighlight({ id: 2, location: 10 });
  const middle = makeHighlight({ id: 3, location: 20 });

  const result = sortHighlights([high, low, middle], defaultSettings);

  assert.deepEqual(result.map((highlight) => highlight.id), [2, 3, 1]);
});

test('SC3/KT3 sorts locations from highest to lowest when newest comes first', () => {
  const high = makeHighlight({ id: 1, location: 30 });
  const low = makeHighlight({ id: 2, location: 10 });

  const result = sortHighlights([low, high], { ...defaultSettings, highlightSortOldestToNewest: false });

  assert.deepEqual(result.map((highlight) => highlight.id), [1, 2]);
});

test('SC3/KT3 reverses chronological input when oldest comes first', () => {
  const newest = makeHighlight({ id: 1 });
  const oldest = makeHighlight({ id: 2 });
  const settings = { ...defaultSettings, highlightSortByLocation: false };

  const result = sortHighlights([newest, oldest], settings);

  assert.deepEqual(result.map((highlight) => highlight.id), [2, 1]);
});

test('SC3/KT3 preserves chronological input when newest comes first', () => {
  const newest = makeHighlight({ id: 1 });
  const oldest = makeHighlight({ id: 2 });
  const settings = { ...defaultSettings, highlightSortByLocation: false, highlightSortOldestToNewest: false };

  const result = sortHighlights([newest, oldest], settings);

  assert.deepEqual(result.map((highlight) => highlight.id), [1, 2]);
});

test('SC3/KT3 builds a Kindle location URL for a book with an ASIN and location', () => {
  const result = formatHighlight(makeHighlight({ location: 42 }), makeBook({ asin: 'B000TEST' }));

  assert.equal(result.location_url, 'https://readwise.io/to_kindle?action=open&asin=B000TEST&location=42');
});

test('SC3/KT3 omits the Kindle location URL without an ASIN', () => {
  const result = formatHighlight(makeHighlight({ location: 42 }), makeBook({ asin: null }));

  assert.equal(result.location_url, null);
});

test('SC3/KT3 omits the Kindle location URL without a location', () => {
  const result = formatHighlight(makeHighlight({ location: 0 }), makeBook());

  assert.equal(result.location_url, null);
});

test('SC3/KT3 removes the colour name from a highlight tag list', () => {
  const highlight = makeHighlight({
    color: 'yellow',
    tags: [
      { id: 1, name: 'yellow' },
      { id: 2, name: 'deep work' },
    ],
  });

  const result = formatHighlight(highlight, makeBook());

  assert.equal(result.tags, '#deep-work');
});

test('SC3/KT3 escapes configured metadata fields when rendering frontmatter', () => {
  const env = new ReadwiseEnvironment();
  const template = 'title: {{ title }}\nauthor: {{ author | join(\', \') }}\ncategory: {{ category }}';

  const result = renderFrontmatterTemplate(template, env, makeMetadata());

  assert.equal(result, 'title: "A: Title"\nauthor: "Jane Doe"\ncategory: books');
});
