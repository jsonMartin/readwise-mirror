import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import type { Highlight } from 'types/library';
import { createdDate, lastHighlightedDate, updatedDate } from 'utils/highlight-date-utils';

function highlight(dates: Pick<Highlight, 'highlighted_at' | 'updated_at' | 'created_at'>): Highlight {
  return dates as Highlight;
}

test('SC1/KT1 returns the latest highlighted date', () => {
  const highlights = [
    highlight({ highlighted_at: '2024-01-01T10:00:00Z', updated_at: '', created_at: '' }),
    highlight({ highlighted_at: '2024-03-01T10:00:00Z', updated_at: '', created_at: '' }),
    highlight({ highlighted_at: '2024-02-01T10:00:00Z', updated_at: '', created_at: '' }),
  ];

  const result = lastHighlightedDate(highlights);

  assert.equal(result, '2024-03-01T10:00:00Z');
});

test('SC1/KT1 returns the latest updated date', () => {
  const highlights = [
    highlight({ highlighted_at: '', updated_at: '2024-04-01T10:00:00Z', created_at: '' }),
    highlight({ highlighted_at: '', updated_at: '2024-02-01T10:00:00Z', created_at: '' }),
    highlight({ highlighted_at: '', updated_at: '2024-05-01T10:00:00Z', created_at: '' }),
  ];

  const result = updatedDate(highlights);

  assert.equal(result, '2024-05-01T10:00:00Z');
});

test('SC1/KT1 returns the earliest created date', () => {
  const highlights = [
    highlight({ highlighted_at: '', updated_at: '', created_at: '2024-03-01T10:00:00Z' }),
    highlight({ highlighted_at: '', updated_at: '', created_at: '2024-01-01T10:00:00Z' }),
    highlight({ highlighted_at: '', updated_at: '', created_at: '2024-02-01T10:00:00Z' }),
  ];

  const result = createdDate(highlights);

  assert.equal(result, '2024-01-01T10:00:00Z');
});

test('SC1/KT1 returns null for an empty highlight list', () => {
  const highlights: Highlight[] = [];

  assert.equal(lastHighlightedDate(highlights), null);
  assert.equal(updatedDate(highlights), null);
  assert.equal(createdDate(highlights), null);
});

test('SC1/KT1 returns null for a missing highlight list', () => {
  const highlights = undefined as unknown as Highlight[];

  assert.equal(lastHighlightedDate(highlights), null);
  assert.equal(updatedDate(highlights), null);
  assert.equal(createdDate(highlights), null);
});
