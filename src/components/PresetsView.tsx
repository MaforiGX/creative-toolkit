import { useMemo, useState } from 'react';
import { Grid2X2, Grid3X3, Heart, History, LayoutGrid, Search } from 'lucide-react';
import { PresetCard } from './PresetCard';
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
  onApplyPreset: (resource: LibraryResource) => void;
  onToggleFavorite: (resourceId: string) => void;
}

type CardDensity = 'compact' | 'standard' | 'large';

const GRID_CLASS: Record<CardDensity, string> = {
  compact: 'grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-5 2xl:grid-cols-6',
  standard: 'grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5',
  large: 'grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3',
};

export function PresetsView({
  language,
  resources,
  favorites,
  recent,
  gifAutoplay,
  gifMaxSizeMb,
  onSelectPreset,
  onApplyPreset,
  onToggleFavorite,
}: PresetsViewProps) {
  const t = getTranslations(language);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [appFilter, setAppFilter] = useState<AdobeApp | 'All'>('All');
  const [scope, setScope] = useState<'all' | 'favorites' | 'recent'>('all');
  const [density, setDensity] = useState<CardDensity>('standard');

  const favSet = useMemo(() => new Set(favorites), [favorites]);
  const recentSet = useMemo(() => new Set(recent.map((r) => r.resourceId)), [recent]);

  const filtered = useMemo(() => {
    const base = searchResources(resources, {
      query,
      types: ['preset'],
      app: appFilter,
      category,
    });
    const scoped =
      scope === 'favorites'
        ? base.filter((r) => favSet.has(r.id))
        : scope === 'recent'
          ? base.filter((r) => recentSet.has(r.id))
          : base;
    return [...scoped].sort((a, b) => Number(Boolean(b.previewUrl)) - Number(Boolean(a.previewUrl)));
  }, [resources, query, appFilter, category, scope, favSet, recentSet]);

  return (
    <div className="space-y-5 ct-animate-fade-up">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-semibold text-white sm:text-2xl">
            {t.presets.title}{' '}
            <span className="font-mono text-xs font-normal text-zinc-500">({filtered.length})</span>
          </h1>
          <p className="mt-0.5 truncate text-xs text-zinc-400 sm:text-sm">{t.presets.subtitle}</p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <div className="flex items-center gap-0.5 rounded-lg border border-[#262238] bg-[#13111C] p-0.5">
            {(['all', 'favorites', 'recent'] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setScope(item)}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  scope === item ? 'bg-violet-600 text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {item === 'favorites' && <Heart className="h-3 w-3" aria-hidden="true" />}
                {item === 'recent' && <History className="h-3 w-3" aria-hidden="true" />}
                <span>
                  {item === 'all' ? (language === 'ru' ? 'Все' : 'All') : item === 'favorites' ? 'Fav' : 'Recent'}
                </span>
              </button>
            ))}
          </div>

          <div
            className="flex items-center gap-0.5 rounded-lg border border-[#262238] bg-[#13111C] p-1"
            role="group"
            aria-label={language === 'ru' ? 'Размер карточек' : 'Card size'}
          >
            <button
              type="button"
              onClick={() => setDensity('compact')}
              title={language === 'ru' ? 'Компактно' : 'Compact'}
              aria-pressed={density === 'compact'}
              className={`rounded-md p-1.5 transition-colors ${density === 'compact' ? 'bg-violet-600 text-white' : 'text-zinc-400 hover:text-white'}`}
            >
              <Grid3X3 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setDensity('standard')}
              title={language === 'ru' ? 'Обычно' : 'Standard'}
              aria-pressed={density === 'standard'}
              className={`rounded-md p-1.5 transition-colors ${density === 'standard' ? 'bg-violet-600 text-white' : 'text-zinc-400 hover:text-white'}`}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setDensity('large')}
              title={language === 'ru' ? 'Крупно' : 'Large'}
              aria-pressed={density === 'large'}
              className={`rounded-md p-1.5 transition-colors ${density === 'large' ? 'bg-violet-600 text-white' : 'text-zinc-400 hover:text-white'}`}
            >
              <Grid2X2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Filters toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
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
        <div className={`grid ${GRID_CLASS[density]}`}>
          {filtered.map((item) => (
            <PresetCard
              key={item.id}
              resource={item}
              isFavorite={favSet.has(item.id)}
              language={language}
              gifAutoplay={gifAutoplay}
              gifMaxSizeMb={gifMaxSizeMb}
              compact={density === 'compact'}
              onSelect={onSelectPreset}
              onApply={onApplyPreset}
              onToggleFavorite={onToggleFavorite}
            />
          ))}
        </div>
      )}
    </div>
  );
}
