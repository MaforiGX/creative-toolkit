import { useMemo, useState } from 'react';
import {
  ArrowRight,
  AudioWaveform,
  Captions,
  Heart,
  History,
  Layers,
  Music2,
  Pause,
  Play,
  Search,
  Upload,
} from 'lucide-react';
import { PresetCard } from './PresetCard';
import { LazyPreview } from './LazyPreview';
import { getTranslations } from '../core/i18n';
import { formatDuration, formatRelativeDate } from '../core/storage';
import type { Language, LibraryResource, NavSection, RecentEntry } from '../core/types';

interface HomeViewProps {
  language: Language;
  resources: LibraryResource[];
  favorites: string[];
  recent: RecentEntry[];
  gifAutoplay: boolean;
  gifMaxSizeMb: number;
  playingId: string | null;
  isPlaying: boolean;
  onNavigate: (section: NavSection) => void;
  onQuickSearch: (query: string) => void;
  onSelectPreset: (resource: LibraryResource) => void;
  onApplyPreset: (resource: LibraryResource) => void;
  onToggleFavorite: (resourceId: string) => void;
  onPlayAudio: (resource: LibraryResource) => void;
  onImportAudio: (resource: LibraryResource, addToTimeline: boolean) => void;
}

export function HomeView({
  language,
  resources,
  favorites,
  recent,
  gifAutoplay,
  gifMaxSizeMb,
  playingId,
  isPlaying,
  onNavigate,
  onQuickSearch,
  onSelectPreset,
  onApplyPreset,
  onToggleFavorite,
  onPlayAudio,
  onImportAudio,
}: HomeViewProps) {
  const t = getTranslations(language);
  const [heroCategory, setHeroCategory] = useState<string>('All');
  const favSet = useMemo(() => new Set(favorites), [favorites]);

  const available = useMemo(() => resources.filter((r) => r.status !== 'missing'), [resources]);
  const presets = useMemo(() => {
    const list = available.filter((r) => r.type === 'preset');
    return [...list].sort((a, b) => Number(Boolean(b.previewUrl)) - Number(Boolean(a.previewUrl)));
  }, [available]);
  const allSfxCount = useMemo(() => available.filter((r) => r.type === 'sfx').length, [available]);
  const sfxItems = useMemo(() => available.filter((r) => r.type === 'sfx').slice(0, 6), [available]);
  const musicCount = useMemo(() => available.filter((r) => r.type === 'music').length, [available]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const p of presets) set.add(p.category);
    return Array.from(set).sort();
  }, [presets]);

  const filteredPresets = useMemo(() => {
    if (heroCategory === 'All') return presets;
    return presets.filter((p) => p.category === heroCategory);
  }, [presets, heroCategory]);

  const byId = useMemo(() => new Map(resources.map((r) => [r.id, r])), [resources]);

  const recentItems = useMemo(
    () =>
      recent
        .map((entry) => ({ entry, resource: byId.get(entry.resourceId) }))
        .filter((pair): pair is { entry: RecentEntry; resource: LibraryResource } => Boolean(pair.resource))
        .slice(0, 6),
    [recent, byId]
  );

  const favPresets = useMemo(
    () =>
      favorites
        .map((id) => byId.get(id))
        .filter((item): item is LibraryResource => Boolean(item && item.type === 'preset'))
        .slice(0, 4),
    [favorites, byId]
  );

  const heroThumbs = useMemo(() => presets.filter((p) => p.previewUrl).slice(0, 3), [presets]);
  const searchPlaceholder =
    language === 'ru' ? 'Поиск пресета, SFX, LUT, .aep...' : 'Search presets, SFX, LUT, .aep...';

  return (
    <div className="space-y-4 sm:space-y-5 ct-animate-fade-up">
      {/* Compact Hero Discovery Banner (fits comfortably inside medium AE panels) */}
      <section className="relative overflow-hidden rounded-xl border border-[#2A2442] bg-[#120F1C] px-4 py-4 sm:px-6 sm:py-5">
        {/* Subtle layered backdrop using user's own local preset previews */}
        {heroThumbs.length > 0 && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-25" aria-hidden="true">
            <div className="grid h-full w-full grid-cols-3 gap-2 blur-md scale-110">
              {heroThumbs.map((thumb) => (
                <LazyPreview
                  key={thumb.id}
                  resource={thumb}
                  gifAutoplay={false}
                  gifMaxSizeMb={gifMaxSizeMb}
                  forceActive
                  className="h-full w-full"
                />
              ))}
            </div>
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D0B14] via-[#120F1C]/82 to-[#120F1C]/75" />
          </div>
        )}
        <div
          className="pointer-events-none absolute -top-20 left-1/2 h-44 w-[28rem] -translate-x-1/2 rounded-full bg-violet-600/20 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative mx-auto flex max-w-2xl flex-col items-center text-center">
          <h1 className="font-display text-lg font-bold tracking-tight text-white sm:text-2xl">
            {language === 'ru' ? 'Начни создавать' : 'Start creating'}
          </h1>
          <p className="mt-0.5 text-[11px] text-zinc-300 sm:text-xs">
            {language === 'ru'
              ? `${pluralizeRu(presets.length, 'пресет', 'пресета', 'пресетов')} · ${allSfxCount} SFX · ${pluralizeRu(musicCount, 'трек', 'трека', 'треков')} — всё локально, в один клик`
              : `${presets.length} presets · ${allSfxCount} SFX · ${musicCount} tracks — all local, one click`}
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              onQuickSearch(String(fd.get('q') ?? ''));
            }}
            className="mt-3 flex w-full max-w-lg items-center gap-1.5 rounded-xl border border-[#342D52] bg-[#0B0912]/85 p-1 backdrop-blur-md transition-colors focus-within:border-violet-500"
          >
            <Search className="ml-2 h-3.5 w-3.5 shrink-0 text-zinc-400" aria-hidden="true" />
            <input
              name="q"
              type="search"
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="min-w-0 flex-1 bg-transparent py-1 text-xs text-white placeholder:text-zinc-500 focus:outline-none sm:text-sm"
            />
            <button
              type="submit"
              className="shrink-0 rounded-lg bg-violet-600 px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-violet-500 whitespace-nowrap"
            >
              {language === 'ru' ? 'Найти' : 'Search'}
            </button>
          </form>
        </div>
      </section>

      {/* Horizontal Category Filter Strip + Quick Section Jumps */}
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
        <button
          type="button"
          onClick={() => setHeroCategory('All')}
          className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
            heroCategory === 'All'
              ? 'bg-violet-600 text-white'
              : 'border border-[#262238] bg-[#13111C] text-zinc-300 hover:border-violet-500/40 hover:text-white'
          }`}
        >
          <Layers className="h-3 w-3" aria-hidden="true" />
          <span>{language === 'ru' ? 'Все' : 'All'}</span>
        </button>

        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setHeroCategory(cat)}
            className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
              heroCategory === cat
                ? 'bg-violet-600 text-white'
                : 'border border-[#262238] bg-[#13111C] text-zinc-300 hover:border-violet-500/40 hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}

        <div className="mx-0.5 h-3.5 w-px shrink-0 bg-[#272338]" aria-hidden="true" />

        <button
          type="button"
          onClick={() => onNavigate('sfx')}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#262238] bg-[#13111C] px-2.5 py-1 text-[11px] font-medium text-zinc-300 transition-colors hover:border-violet-500/40 hover:text-white whitespace-nowrap"
        >
          <AudioWaveform className="h-3 w-3 text-violet-300" aria-hidden="true" />
          <span>SFX</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('music')}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#262238] bg-[#13111C] px-2.5 py-1 text-[11px] font-medium text-zinc-300 transition-colors hover:border-violet-500/40 hover:text-white whitespace-nowrap"
        >
          <Music2 className="h-3 w-3 text-violet-300" aria-hidden="true" />
          <span>Music</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('subtitles')}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#262238] bg-[#13111C] px-2.5 py-1 text-[11px] font-medium text-zinc-300 transition-colors hover:border-violet-500/40 hover:text-white whitespace-nowrap"
        >
          <Captions className="h-3 w-3 text-violet-300" aria-hidden="true" />
          <span>{language === 'ru' ? 'Титры' : 'Subtitles'}</span>
        </button>
      </div>

      {/* Main Visual Preset Gallery (1-click Apply / Favorite right on cards!) */}
      <section aria-labelledby="home-gallery-heading">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <h2 id="home-gallery-heading" className="font-display text-sm font-semibold text-white sm:text-base">
            {heroCategory === 'All'
              ? language === 'ru'
                ? 'Пресеты и шаблоны'
                : 'Presets & Templates'
              : heroCategory}
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('presets')}
            className="inline-flex items-center gap-1 text-xs font-medium text-violet-300 transition-colors hover:text-violet-200 whitespace-nowrap"
          >
            <span>{t.home.viewAll}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {filteredPresets.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#2A263E] bg-[#13111C]/60 px-5 py-8 text-center text-sm text-zinc-400">
            {t.presets.empty}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {filteredPresets.slice(0, 8).map((item) => (
              <PresetCard
                key={item.id}
                resource={item}
                isFavorite={favSet.has(item.id)}
                language={language}
                gifAutoplay={gifAutoplay}
                gifMaxSizeMb={gifMaxSizeMb}
                compact
                onSelect={onSelectPreset}
                onApply={onApplyPreset}
                onToggleFavorite={onToggleFavorite}
              />
            ))}
          </div>
        )}
      </section>

      {/* Favorites Shelf (shown when user has favorited presets) */}
      {favPresets.length > 0 && (
        <section aria-labelledby="home-favorites-heading">
          <div className="mb-3.5 flex items-center justify-between">
            <h2 id="home-favorites-heading" className="inline-flex items-center gap-2 font-display text-base font-semibold text-white">
              <Heart className="h-4 w-4 text-violet-400" aria-hidden="true" />
              <span>{t.home.favoritesTitle}</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('favorites')}
              className="text-xs font-medium text-violet-300 hover:text-violet-200"
            >
              {t.home.viewAll}
            </button>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {favPresets.map((item) => (
              <PresetCard
                key={item.id}
                resource={item}
                isFavorite
                language={language}
                gifAutoplay={gifAutoplay}
                gifMaxSizeMb={gifMaxSizeMb}
                compact
                onSelect={onSelectPreset}
                onApply={onApplyPreset}
                onToggleFavorite={onToggleFavorite}
              />
            ))}
          </div>
        </section>
      )}

      {/* Split Bottom Row: Quick SFX Drop-in & Recently Used */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section aria-labelledby="home-sfx-heading">
          <div className="mb-3.5 flex items-center justify-between">
            <h2 id="home-sfx-heading" className="inline-flex items-center gap-2 font-display text-base font-semibold text-white">
              <AudioWaveform className="h-4 w-4 text-violet-400" aria-hidden="true" />
              <span>{language === 'ru' ? 'Быстрые SFX' : 'Quick SFX'}</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('sfx')}
              className="text-xs font-medium text-violet-300 hover:text-violet-200"
            >
              {t.home.viewAll}
            </button>
          </div>

          {sfxItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#2A263E] bg-[#13111C]/60 px-5 py-8 text-center text-sm text-zinc-400">
              {t.audio.emptySfx}
            </div>
          ) : (
            <div className="divide-y divide-[#201C30] overflow-hidden rounded-xl border border-[#242035] bg-[#13111C]">
              {sfxItems.map((item) => {
                const active = playingId === item.id && isPlaying;
                return (
                  <div key={item.id} className="flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-[#1A1727]">
                    <button
                      type="button"
                      onClick={() => onPlayAudio(item)}
                      aria-label={active ? `Pause ${item.name}` : `Play ${item.name}`}
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${
                        active ? 'bg-violet-600 text-white' : 'bg-[#201C30] text-violet-200 hover:bg-violet-600 hover:text-white'
                      }`}
                    >
                      {active ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="ml-0.5 h-3.5 w-3.5" aria-hidden="true" />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-white">{item.name}</span>
                      <span className="block truncate font-mono text-[11px] tabular-nums text-zinc-400">
                        {item.category} · {formatDuration(item.durationSec)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onImportAudio(item, true)}
                      title={t.audio.addToTimeline}
                      aria-label={`${t.audio.addToTimeline}: ${item.name}`}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-violet-600/85 px-2.5 py-1.5 text-[11px] font-medium text-white transition-colors hover:bg-violet-500 whitespace-nowrap"
                    >
                      <Upload className="h-3 w-3" aria-hidden="true" />
                      <span className="hidden sm:inline">{t.audio.addToTimeline}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section aria-labelledby="home-recent-heading">
          <div className="mb-3.5 flex items-center justify-between">
            <h2 id="home-recent-heading" className="inline-flex items-center gap-2 font-display text-base font-semibold text-white">
              <History className="h-4 w-4 text-violet-400" aria-hidden="true" />
              <span>{t.home.recentTitle}</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('recent')}
              className="text-xs font-medium text-violet-300 hover:text-violet-200"
            >
              {t.home.viewAll}
            </button>
          </div>

          {recentItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#2A263E] bg-[#13111C]/60 px-5 py-8 text-center text-sm text-zinc-400">
              {t.home.emptyRecent}
            </div>
          ) : (
            <div className="divide-y divide-[#201C30] overflow-hidden rounded-xl border border-[#242035] bg-[#13111C]">
              {recentItems.map(({ entry, resource }) => (
                <button
                  key={`${resource.id}-${entry.usedAt}`}
                  type="button"
                  onClick={() => (resource.type === 'preset' ? onSelectPreset(resource) : onPlayAudio(resource))}
                  className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-[#1B1829]"
                >
                  {resource.type === 'preset' ? (
                    <LazyPreview
                      resource={resource}
                      gifAutoplay={gifAutoplay}
                      gifMaxSizeMb={gifMaxSizeMb}
                      className="h-9 w-14 shrink-0 rounded-md"
                    />
                  ) : (
                    <div className="flex h-9 w-14 shrink-0 items-center justify-center rounded-md bg-[#1D192B] text-violet-300">
                      {resource.type === 'sfx' ? <AudioWaveform className="h-4 w-4" /> : <Music2 className="h-4 w-4" />}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-white">{resource.name}</span>
                    <span className="block truncate text-xs text-zinc-400">
                      {resource.category} · .{resource.format} · {formatRelativeDate(entry.usedAt, language)}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function pluralizeRu(count: number, one: string, few: string, many: string): string {
  const mod100 = Math.abs(count) % 100;
  const mod10 = mod100 % 10;
  if (mod100 > 10 && mod100 < 20) return `${count} ${many}`;
  if (mod10 > 1 && mod10 < 5) return `${count} ${few}`;
  if (mod10 === 1) return `${count} ${one}`;
  return `${count} ${many}`;
}

