import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import type { ReadwiseDocument } from 'types/document';
import { escapeMetadata, escapeValue } from 'utils/metadata-escape-utils';

test('SC2/KT2 leaves already-quoted YAML scalars unchanged', () => {
  const doubleQuoted = '"A quoted value"';
  const singleQuoted = "'It''s quoted'";

  assert.equal(escapeValue(doubleQuoted), doubleQuoted);
  assert.equal(escapeValue(singleQuoted), singleQuoted);
});

test('SC2/KT2 quotes plain strings', () => {
  const result = escapeValue('A plain value');

  assert.equal(result, '"A plain value"');
});

test('SC2/KT2 collapses internal newlines and whitespace by default', () => {
  const result = escapeValue('  First line\n  Second   line  ');

  assert.equal(result, '"First line Second line"');
});

test('SC2/KT2 emits an indented folded block for multiline values', () => {
  const result = escapeValue('First line\nSecond line', { multiline: true });

  assert.equal(result, '>-\n  First line\n  Second line');
});

test('SC2/KT2 rewrites only the requested metadata fields', () => {
  const metadata = {
    title: 'A title',
    sanitized_title: 'A title',
    category: 'books',
  } as ReadwiseDocument;

  const result = escapeMetadata(metadata, ['title']);

  assert.equal(result.title, '"A title"');
  assert.equal(result.sanitized_title, 'A title');
  assert.equal(result.category, 'books');
});

test('SC2/KT2 maps string arrays element by element', () => {
  const metadata = {
    author: ['Jane Doe', '"Already quoted"'],
    num_highlights: 2,
  } as ReadwiseDocument;

  const result = escapeMetadata(metadata, ['author', 'num_highlights']);

  assert.deepEqual(result.author, ['"Jane Doe"', '"Already quoted"']);
  assert.equal(result.num_highlights, 2);
});
