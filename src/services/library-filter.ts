import type { Export, Library } from 'types/library';
import type { PluginSettings } from 'types/settings';

export type TagFilterSettings = Pick<PluginSettings, 'filterNotesByTag' | 'filteredTags'>;

function normalizeTag(tag: string): string {
  const trimmed = tag.trim();
  return (trimmed.startsWith('#') ? trimmed.slice(1) : trimmed).toLowerCase();
}

function matchesTags(book: Export, configuredTags: string[]): boolean {
  return (book.book_tags ?? []).some((tag) => configuredTags.includes(normalizeTag(tag.name)));
}

/**
 * Filters a library to books carrying at least one configured document tag.
 *
 * The input library is never mutated. Categories and the highlight count are
 * recomputed from the surviving books only.
 */
export function filterLibraryByTags(library: Library, settings: TagFilterSettings): Library {
  const configuredTags = (settings.filteredTags ?? []).map(normalizeTag).filter((tag) => tag.length > 0);
  const active = settings.filterNotesByTag && configuredTags.length > 0;

  const books: Library['books'] = {};
  const categories = new Set<string>();
  let highlightCount = 0;

  for (const [id, book] of Object.entries(library.books)) {
    if (active && !matchesTags(book, configuredTags)) {
      continue;
    }
    books[id] = book;
    categories.add(book.category);
    highlightCount += book.highlights.length;
  }

  return { books, categories, highlightCount };
}
