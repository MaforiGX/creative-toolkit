import { useMemo, useState } from 'react';
import { FolderInput, Heart, Pause, Play, Search, Upload } from 'lucide-react';
import { getTranslations } from '../core/i18n';
import { searchResources } from '../core/search';
import { formatDuration } from '../core/storage';
import type { Language, LibraryResource } from '../core/types';

interface AudioViewProps {
  mode: 'sfx' | 'music';
  language: Language;
  resources: LibraryResource[];
  favorites: string[];
  playingId: string | null;
  isPlaying: boolean;
  onTogglePlay: (resource: LibraryResource) => void;
  onToggleFavorite: (resourceId: string) => void;
  onImport: (resource: LibraryResource, addToTimeline: boolean) => Promise<void>;
}

export function AudioView({
  mode,
  language,
  resources,
  favorites,
  playingId,
  isPlaying,
  onTogglePlay,
  onToggleFavorite,
  onImport,
}: AudioViewProps) {
  const t = getTranslations(language);
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  const favSet = useMemo(() => new Set(favorites), [favorites]);

  const typeItems = useMemo(
    () => resources.filter((r) => r.type === mode && r.status !== 'missing'),
    [resources, mode]
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const item of typeItems) {
      set.add(mode === 'music' ? item.genre ?? item.category : item.category);
    }
    return ['All', ...Array.from(set).sort()];
  }, [typeItems, mode]);

  const filtered = useMemo(() => {
    const found = searchResources(resources, { query, types: [mode] });
    if (selectedCategory === 'All') return found;
    return found.filter((item) => (mode === 'music' ? item.genre ?? item.category : item.category) === selectedCategory);
  }, [resources, query, mode, selectedCategory]);

  return (
    <div className="space-y-6 ct-animate-fade-up">
      <div>
        <h1 className="font-display text-2xl font-semibold text-white">
          {mode === 'sfx' ? t.audio.sfxTitle : t.audio.musicTitle}
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          {mode === 'sfx' ? t.audio.sfxSubtitle : t.audio.musicSubtitle}
        </p>
      </div>

      {/* Search + category tabs */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={mode === 'sfx' ? t.audio.searchSfx : t.audio.searchMusic}
            aria-label={mode === 'sfx' ? t.audio.searchSfx : t.audio.searchMusic}
            className="w-full rounded-lg border border-[#272338] bg-[#13111C] py-2 pl-9 pr-3 text-sm text-white placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none"
          />
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === cat
                  ? 'bg-violet-500/20 text-violet-200 ring-1 ring-violet-500/40'
                  : 'bg-[#13111C] text-zinc-400 hover:bg-[#1B1829] hover:text-zinc-200'
              }`}
            >
              {cat === 'All' ? (language === 'ru' ? 'Все' : 'All') : cat}
            </button>
          ))}
        </div>
      </div>

      {/* Audio list */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#2A263E] bg-[#13111C]/60 px-6 py-12 text-center text-sm text-zinc-400">
          {mode === 'sfx' ? t.audio.emptySfx : t.audio.emptyMusic}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#242035] bg-[#13111C] divide-y divide-[#201C30]">
          {filtered.map((item) => {
            const active = playingId === item.id && isPlaying;
            const isFav = favSet.has(item.id);
            return (
              <div
                key={item.id}
                className={`flex flex-wrap items-center gap-3 px-4 py-3 transition-colors sm:flex-nowrap ${
                  playingId === item.id ? 'bg-violet-500/8' : 'hover:bg-[#1A1727]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onTogglePlay(item)}
                  aria-label={active ? `Pause ${item.name}` : `Play ${item.name}`}
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors ${
                    active
                      ? 'bg-violet-600 text-white'
                      : 'bg-[#201C30] text-violet-200 hover:bg-violet-600 hover:text-white'
                  }`}
                >
                  {active ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="ml-0.5 h-4 w-4" aria-hidden="true" />}
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium text-white">{item.name}</span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-zinc-400">
                    {mode === 'music' ? (
                      <>
                        <span>{item.author ?? '—'}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{item.genre ?? item.category}</span>
                        {item.bpm ? (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="font-mono tabular-nums">{item.bpm} BPM</span>
                          </>
                        ) : null}
                      </>
                    ) : (
                      <>
                        <span>{item.category}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono">{item.fileName}</span>
                      </>
                    )}
                  </p>
                </div>

                <span className="font-mono text-xs tabular-nums text-zinc-400 shrink-0">
                  {formatDuration(item.durationSec)}
                </span>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onImport(item, false)}
                    title={t.audio.addToProject}
                    aria-label={`${t.audio.addToProject}: ${item.name}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#2C2740] px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-violet-500/40 hover:text-white whitespace-nowrap"
                  >
                    <FolderInput className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden md:inline">{t.audio.addToProject}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onImport(item, true)}
                    title={t.audio.addToTimeline}
                    aria-label={`${t.audio.addToTimeline}: ${item.name}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600/90 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-violet-500 whitespace-nowrap"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden md:inline">{t.audio.addToTimeline}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(item.id)}
                    aria-label={isFav ? `Remove ${item.name} from favorites` : `Add ${item.name} to favorites`}
                    className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-[#221E34] hover:text-violet-300"
                  >
                    <Heart className={`h-4 w-4 ${isFav ? 'fill-violet-400 text-violet-400' : ''}`} aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
