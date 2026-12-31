import { useMemo, useState } from 'react';
import { AudioWaveform, Music2, Search } from 'lucide-react';
import { LazyPreview } from './LazyPreview';
import { getTranslations } from '../core/i18n';
import { searchResources } from '../core/search';
import { formatDuration } from '../core/storage';
import type { AdobeApp, Language, LibraryResource, ResourceType } from '../core/types';

interface SearchViewProps {
  language: Language;
  resources: LibraryResource[];
  initialQuery: string;
  gifAutoplay: boolean;
  gifMaxSizeMb: number;
  onSelectPreset: (resource: LibraryResource) => void;
  onTogglePlay: (resource: LibraryResource) => void;
}

export function SearchView({
  language,
  resources,
  initialQuery,
  gifAutoplay,
  gifMaxSizeMb,
  onSelectPreset,
  onTogglePlay,
}: SearchViewProps) {
  const t = getTranslations(language);
  const [query, setQuery] = useState(initialQuery);
  const [typeFilter, setTypeFilter] = useState<ResourceType | 'all'>('all');
  const [appFilter, setAppFilter] = useState<AdobeApp | 'All'>('All');
  const [categoryFilter, setCategoryFilter] = useState('All');

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const r of resources) {
      if (r.status !== 'missing') set.add(r.category);
    }
    return ['All', ...Array.from(set).sort()];
  }, [resources]);

  const results = useMemo(
    () =>
      searchResources(resources, {
        query,
        types: typeFilter === 'all' ? undefined : [typeFilter],
        app: appFilter,
        category: categoryFilter,
      }),
    [resources, query, typeFilter, appFilter, categoryFilter]
  );

  return (
    <div className="space-y-6 ct-animate-fade-up">
      <div>
        <h1 className="font-display text-2xl font-semibold text-white">{t.search.title}</h1>
        <p className="mt-1 text-sm text-zinc-400">{t.search.subtitle}</p>
      </div>

      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.search.placeholder}
            aria-label={t.search.placeholder}
            className="w-full rounded-xl border border-[#2B2740] bg-[#13111C] py-3 pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 rounded-lg border border-[#262238] bg-[#13111C] p-1">
            {(['all', 'preset', 'sfx', 'music'] as const).map((tp) => (
              <button
                key={tp}
                type="button"
                onClick={() => setTypeFilter(tp)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  typeFilter === tp ? 'bg-violet-600 text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {tp === 'all' ? (language === 'ru' ? 'Все' : 'All') : tp === 'preset' ? 'Presets' : tp.toUpperCase()}
              </button>
            ))}
          </div>

          <select
            value={appFilter}
            onChange={(e) => setAppFilter(e.target.value as AdobeApp | 'All')}
            aria-label="Filter by Adobe app"
            className="rounded-lg border border-[#272338] bg-[#13111C] px-3 py-1.5 text-xs text-zinc-100 focus:border-violet-500 focus:outline-none"
          >
            <option value="All">{t.presets.allApps}</option>
            <option value="After Effects">After Effects</option>
            <option value="Premiere Pro">Premiere Pro</option>
            <option value="Both">Both</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="rounded-lg border border-[#272338] bg-[#13111C] px-3 py-1.5 text-xs text-zinc-100 focus:border-violet-500 focus:outline-none"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'All' ? t.presets.allCategories : cat}
              </option>
            ))}
          </select>

          <span className="ml-auto font-mono text-xs tabular-nums text-zinc-400">
            {t.search.resultsLabel}: {results.length}
          </span>
        </div>
      </div>

      {results.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#2A263E] bg-[#13111C]/60 px-6 py-12 text-center text-sm text-zinc-400">
          {t.search.empty}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#242035] bg-[#13111C] divide-y divide-[#201C30]">
          {results.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => (item.type === 'preset' ? onSelectPreset(item) : onTogglePlay(item))}
              className="flex w-full items-center gap-3.5 px-4 py-3 text-left transition-colors hover:bg-[#1A1727]"
            >
              {item.type === 'preset' ? (
                <LazyPreview
                  resource={item}
                  gifAutoplay={gifAutoplay}
                  gifMaxSizeMb={gifMaxSizeMb}
                  className="h-11 w-16 shrink-0 rounded-md"
                />
              ) : (
                <div className="flex h-11 w-16 shrink-0 items-center justify-center rounded-md bg-[#1F1B2E] text-violet-300">
                  {item.type === 'sfx' ? <AudioWaveform className="h-4 w-4" /> : <Music2 className="h-4 w-4" />}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-white">{item.name}</span>
                <p className="mt-0.5 truncate text-xs text-zinc-400">
                  {item.type.toUpperCase()} · {item.category} · {item.application} · .{item.format}
                  {item.author ? ` · ${item.author}` : ''}
                </p>
              </div>

              {item.durationSec && (
                <span className="font-mono text-xs tabular-nums text-zinc-400 shrink-0">
                  {formatDuration(item.durationSec)}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
