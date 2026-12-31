import { ArrowRight, AudioWaveform, Captions, Heart, History, Layers, Music2, Search } from 'lucide-react';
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
  onNavigate: (section: NavSection) => void;
  onQuickSearch: (query: string) => void;
  onSelectPreset: (resource: LibraryResource) => void;
  onPlayAudio: (resource: LibraryResource) => void;
}

export function HomeView({
  language,
  resources,
  favorites,
  recent,
  gifAutoplay,
  gifMaxSizeMb,
  onNavigate,
  onQuickSearch,
  onSelectPreset,
  onPlayAudio,
}: HomeViewProps) {
  const t = getTranslations(language);
  const available = resources.filter((r) => r.status !== 'missing');
  const presetsCount = available.filter((r) => r.type === 'preset').length;
  const sfxCount = available.filter((r) => r.type === 'sfx').length;
  const musicCount = available.filter((r) => r.type === 'music').length;

  const byId = new Map(resources.map((r) => [r.id, r]));
  const recentItems = recent
    .map((entry) => ({ entry, resource: byId.get(entry.resourceId) }))
    .filter((pair): pair is { entry: RecentEntry; resource: LibraryResource } => Boolean(pair.resource))
    .slice(0, 6);

  const favItems = favorites
    .map((id) => byId.get(id))
    .filter((item): item is LibraryResource => Boolean(item))
    .slice(0, 6);

  const quickCards: Array<{
    section: NavSection;
    title: string;
    detail: string;
    icon: typeof Layers;
    accent: string;
  }> = [
    {
      section: 'presets',
      title: 'Presets',
      detail: `${presetsCount} ${t.home.resourcesCount}`,
      icon: Layers,
      accent: 'from-violet-600/20 to-indigo-600/10',
    },
    {
      section: 'sfx',
      title: 'SFX',
      detail: `${sfxCount} ${t.home.resourcesCount}`,
      icon: AudioWaveform,
      accent: 'from-purple-600/20 to-fuchsia-600/10',
    },
    {
      section: 'music',
      title: 'Music',
      detail: `${musicCount} ${t.home.resourcesCount}`,
      icon: Music2,
      accent: 'from-indigo-600/20 to-violet-600/10',
    },
    {
      section: 'subtitles',
      title: 'Auto Subtitles',
      detail: 'Whisper · SRT / VTT',
      icon: Captions,
      accent: 'from-violet-500/20 to-purple-700/10',
    },
  ];

  const handleOpenResource = (item: LibraryResource) => {
    if (item.type === 'preset') {
      onSelectPreset(item);
    } else {
      onPlayAudio(item);
    }
  };

  return (
    <div className="space-y-8 ct-animate-fade-up">
      {/* Header + Search Everything */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            {t.home.greeting}
          </h1>
          <p className="mt-1 text-sm text-zinc-400">{t.home.subtitle}</p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            onQuickSearch(String(fd.get('q') ?? ''));
          }}
          className="relative w-full lg:max-w-md"
        >
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
          <input
            name="q"
            type="search"
            placeholder={t.home.searchPlaceholder}
            aria-label={t.home.searchPlaceholder}
            className="w-full rounded-xl border border-[#28243B] bg-[#13111C] py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 transition-colors focus:border-violet-500 focus:outline-none"
          />
        </form>
      </div>

      {/* Quick Access */}
      <section aria-labelledby="home-quick-heading">
        <h2 id="home-quick-heading" className="mb-3.5 text-sm font-medium text-zinc-300">
          {t.home.quickAccess}
        </h2>
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {quickCards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.section}
                type="button"
                onClick={() => onNavigate(card.section)}
                className={`group flex flex-col justify-between rounded-xl border border-[#252137] bg-gradient-to-br ${card.accent} bg-[#13111C] p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-500/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500`}
              >
                <div className="flex w-full items-center justify-between">
                  <Icon className="h-5 w-5 text-violet-300" aria-hidden="true" />
                  <ArrowRight className="h-4 w-4 text-zinc-500 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-violet-300" aria-hidden="true" />
                </div>
                <div className="mt-6">
                  <span className="block font-display text-base font-semibold text-white">{card.title}</span>
                  <span className="mt-0.5 block font-mono text-xs tabular-nums text-zinc-400">{card.detail}</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recently Used & Favorites */}
      <div className="grid grid-cols-1 gap-8 xl:grid-cols-2">
        <section aria-labelledby="home-recent-heading">
          <div className="mb-3.5 flex items-center justify-between">
            <h2 id="home-recent-heading" className="inline-flex items-center gap-2 text-sm font-medium text-zinc-200">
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
            <div className="divide-y divide-[#201C30] rounded-xl border border-[#242035] bg-[#13111C]">
              {recentItems.map(({ entry, resource }) => (
                <button
                  key={`${resource.id}-${entry.usedAt}`}
                  type="button"
                  onClick={() => handleOpenResource(resource)}
                  className="flex w-full items-center gap-3.5 px-4 py-3 text-left transition-colors hover:bg-[#1B1829]"
                >
                  {resource.type === 'preset' ? (
                    <LazyPreview
                      resource={resource}
                      gifAutoplay={gifAutoplay}
                      gifMaxSizeMb={gifMaxSizeMb}
                      className="h-10 w-14 shrink-0 rounded-md"
                    />
                  ) : (
                    <div className="flex h-10 w-14 shrink-0 items-center justify-center rounded-md bg-[#1D192B] text-violet-300">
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

        <section aria-labelledby="home-favorites-heading">
          <div className="mb-3.5 flex items-center justify-between">
            <h2 id="home-favorites-heading" className="inline-flex items-center gap-2 text-sm font-medium text-zinc-200">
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

          {favItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#2A263E] bg-[#13111C]/60 px-5 py-8 text-center text-sm text-zinc-400">
              {t.home.emptyFavorites}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {favItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleOpenResource(item)}
                  className="group flex items-center gap-3 rounded-xl border border-[#242035] bg-[#13111C] p-3 text-left transition-colors hover:border-violet-500/40 hover:bg-[#1B1829]"
                >
                  {item.type === 'preset' ? (
                    <LazyPreview
                      resource={item}
                      gifAutoplay={gifAutoplay}
                      gifMaxSizeMb={gifMaxSizeMb}
                      className="h-12 w-16 shrink-0 rounded-lg"
                    />
                  ) : (
                    <div className="flex h-12 w-16 shrink-0 items-center justify-center rounded-lg bg-[#1D192B] text-violet-300">
                      {item.type === 'sfx' ? <AudioWaveform className="h-5 w-5" /> : <Music2 className="h-5 w-5" />}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-white">{item.name}</span>
                    <span className="mt-0.5 block truncate text-xs text-zinc-400">
                      {item.type === 'preset'
                        ? `${item.category} · .${item.format}`
                        : `${formatDuration(item.durationSec)} · .${item.format}`}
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
