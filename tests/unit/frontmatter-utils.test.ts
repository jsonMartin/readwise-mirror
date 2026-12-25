import { strict as assert } from 'node:assert';
import { beforeEach, test } from 'node:test';
import { ReadwiseEnvironment } from 'services/readwise-environment';
import { sanitizeFrontmatterTemplate, validateFrontmatterTemplate } from 'utils/frontmatter-utils';

let env: ReadwiseEnvironment;

beforeEach(() => {
  env = new ReadwiseEnvironment();
});

test('SC6/KT6 strips frontmatter delimiters and trims the template', () => {
  const result = sanitizeFrontmatterTemplate('\n---\ntitle: {{ title }}\n---\n');

  assert.equal(result, 'title: {{ title }}');
});

test('SC6/KT6 rejects a template with a Nunjucks syntax error', () => {
  const result = validateFrontmatterTemplate(env, '{% if title %}title: {{ title }}');

  assert.equal(result.isValidTemplate, false);
  assert.equal(result.isValidYaml, false);
  assert.match(result.error ?? '', /^Template render error:/);
  assert.equal(result.preview, '');
});

test('SC6/KT6 rejects rendered frontmatter with invalid YAML', () => {
  const result = validateFrontmatterTemplate(env, 'title: [unclosed');

  assert.equal(result.isValidTemplate, true);
  assert.equal(result.isValidYaml, false);
  assert.match(result.error ?? '', /^Invalid YAML:/);
  assert.equal(result.preview, 'title: [unclosed');
});

test('SC6/KT6 accepts valid frontmatter and returns its preview', () => {
  const result = validateFrontmatterTemplate(env, '---\ntitle: {{ title }}\n---');

  assert.equal(result.isValidTemplate, true);
  assert.equal(result.isValidYaml, true);
  assert.equal(result.error, undefined);
  assert.match(result.preview ?? '', /^title: /);
});
