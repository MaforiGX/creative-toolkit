import type { AdobeApp, LibraryResource, ResourceType } from './types';

export interface SearchFilter {
  query?: string;
  types?: ResourceType[];
  app?: AdobeApp | 'All';
  category?: string | 'All';
  includeMissing?: boolean;
}

export function matchesAppFilter(resource: LibraryResource, appFilter?: AdobeApp | 'All'): boolean {
  if (!appFilter || appFilter === 'All') return true;
  if (appFilter === 'Both') return resource.application === 'Both';
  return resource.application === appFilter || resource.application === 'Both';
}

export function scoreResourceMatch(resource: LibraryResource, tokens: string[]): number {
  if (tokens.length === 0) return 1;
  const name = resource.name.toLowerCase();
  const fileName = resource.fileName.toLowerCase();
  const author = (resource.author ?? '').toLowerCase();
  const category = resource.category.toLowerCase();
  const genre = (resource.genre ?? '').toLowerCase();
  const format = resource.format.toLowerCase();
  const type = resource.type.toLowerCase();
  const tags = resource.tags.join(' ').toLowerCase();
  const description = (resource.description ?? '').toLowerCase();

  let total = 0;
  for (const token of tokens) {
    let tokenScore = 0;
    if (name === token) tokenScore += 12;
    else if (name.startsWith(token)) tokenScore += 9;
    else if (name.includes(token)) tokenScore += 6;

    if (fileName.includes(token)) tokenScore += 5;
    if (category.includes(token)) tokenScore += 5;
    if (tags.includes(token)) tokenScore += 5;
    if (author.includes(token)) tokenScore += 4;
    if (genre.includes(token)) tokenScore += 4;
    if (format === token || `.${format}` === token) tokenScore += 4;
    if (type === token) tokenScore += 3;
    if (description.includes(token)) tokenScore += 2;

    if (tokenScore === 0) return 0; // All tokens must match
    total += tokenScore;
  }
  return total;
}

export function searchResources(resources: LibraryResource[], filter: SearchFilter): LibraryResource[] {
  const rawQuery = (filter.query ?? '').trim().toLowerCase();
  const tokens = rawQuery.length > 0 ? rawQuery.split(/\s+/).filter(Boolean) : [];
  const typeSet = filter.types && filter.types.length > 0 ? new Set(filter.types) : null;

  const scored: Array<{ item: LibraryResource; score: number }> = [];

  for (const resource of resources) {
    if (!filter.includeMissing && resource.status === 'missing') continue;
    if (typeSet && !typeSet.has(resource.type)) continue;
    if (!matchesAppFilter(resource, filter.app)) continue;
    if (filter.category && filter.category !== 'All' && resource.category !== filter.category) continue;

    const score = scoreResourceMatch(resource, tokens);
    if (score > 0) {
      scored.push({ item: resource, score });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.item.name.localeCompare(b.item.name);
  });

  return scored.map((entry) => entry.item);
}
