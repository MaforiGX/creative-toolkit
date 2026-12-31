import { useMemo, useState } from 'react';
import { Heart, History, Search } from 'lucide-react';
import { LazyPreview } from './LazyPreview';
import { getTranslations } from '../core/i18n';
import { searchResources } from '../core/search';
import { PRESET_CATEGORIES, type AdobeApp, type Language, type LibraryResource, type RecentEntry } from '../core/types';

interface PresetsViewProps {
  language: Language;
  resources: LibraryResource[];
  favorites: string[];
  recent: RecentEntry[];
  gifAutoplay: boolean;
  gifMaxSizeMb: number;
  onSelectPreset: (resource: LibraryResource) => void;
  onToggleFavorite: (resourceId: string) => void;
}

export function PresetsView({
  language,
  resources,
  favorites,
  recent,
  gifAutoplay,
  gifMaxSizeMb,
  onSelectPreset,
  onToggleFavorite,
}: PresetsViewProps) {
  const t = getTranslations(language);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [appFilter, setAppFilter] = useState<AdobeApp | 'All'>('All');
  const [scope, setScope] = useState<'all' | 'favorites' | 'recent'>('all');

  const favSet = useMemo(() => new Set(favorites), [favorites]);
  const recentSet = useMemo(() => new Set(recent.map((r) => r.resourceId)), [recent]);

  const filtered = useMemo(() => {
    const base = searchResources(resources, {
      query,
      types: ['preset'],
      app: appFilter,
      category,
    });
    if (scope === 'favorites') return base.filter((r) => favSet.has(r.id));
    if (scope === 'recent') return base.filter((r) => recentSet.has(r.id));
    return base;
  }, [resources, query, appFilter, category, scope, favSet, recentSet]);

  return (
    <div className="space-y-6 ct-animate-fade-up">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-white">{t.presets.title}</h1>
          <p className="mt-1 text-sm text-zinc-400">{t.presets.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-[#262238] bg-[#13111C] p-1">
            {(['all', 'favorites', 'recent'] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setScope(item)}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  scope === item ? 'bg-violet-600 text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {item === 'favorites' && <Heart className="h-3.5 w-3.5" aria-hidden="true" />}
                {item === 'recent' && <History className="h-3.5 w-3.5" aria-hidden="true" />}
                <span>
                  {item === 'all' ? (language === 'ru' ? 'Все' : 'All') : item === 'favorites' ? 'Favorites' : 'Recent'}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Filters toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.presets.searchPlaceholder}
            aria-label={t.presets.searchPlaceholder}
            className="w-full rounded-lg border border-[#272338] bg-[#13111C] py-2 pl-9 pr-3 text-sm text-white placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none"
          />
        </div>

        <select
          value={appFilter}
          onChange={(e) => setAppFilter(e.target.value as AdobeApp | 'All')}
          aria-label={t.presets.appLabel}
          className="rounded-lg border border-[#272338] bg-[#13111C] pl-3 pr-8 py-2 text-sm text-zinc-100 focus:border-violet-500 focus:outline-none"
        >
          <option value="All">{t.presets.allApps}</option>
          <option value="After Effects">After Effects</option>
          <option value="Premiere Pro">Premiere Pro</option>
          <option value="Both">Both</option>
        </select>
      </div>

      {/* Category tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setCategory('All')}
          className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            category === 'All'
              ? 'bg-violet-500/20 text-violet-200 ring-1 ring-violet-500/40'
              : 'bg-[#13111C] text-zinc-400 hover:bg-[#1B1829] hover:text-zinc-200'
          }`}
        >
          {t.presets.allCategories}
        </button>
        {PRESET_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              category === cat
                ? 'bg-violet-500/20 text-violet-200 ring-1 ring-violet-500/40'
                : 'bg-[#13111C] text-zinc-400 hover:bg-[#1B1829] hover:text-zinc-200'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Preset cards */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#2A263E] bg-[#13111C]/60 px-6 py-12 text-center text-sm text-zinc-400">
          {t.presets.empty}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {filtered.map((item) => {
            const isFav = favSet.has(item.id);
            return (
              <article
                key={item.id}
                className="group flex flex-col overflow-hidden rounded-xl border border-[#242035] bg-[#13111C] transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-500/45"
              >
                <button
                  type="button"
                  onClick={() => onSelectPreset(item)}
                  className="block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-500"
                >
                  <LazyPreview
                    resource={item}
                    gifAutoplay={gifAutoplay}
                    gifMaxSizeMb={gifMaxSizeMb}
                    className="aspect-[4/3] w-full"
                  />
                </button>
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectPreset(item)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <h3 className="truncate font-display text-sm font-semibold text-white group-hover:text-violet-200 transition-colors">
                        {item.name}
                      </h3>
                      <p className="mt-1 truncate text-xs text-zinc-400">
                        {item.category} · {item.application} · <span className="font-mono">.{item.format}</span>
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(item.id)}
                      aria-label={isFav ? `Remove ${item.name} from favorites` : `Add ${item.name} to favorites`}
                      className="shrink-0 rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-[#1E1A2E] hover:text-violet-300"
                    >
                      <Heart className={`h-4 w-4 ${isFav ? 'fill-violet-400 text-violet-400' : ''}`} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
