import { AudioWaveform, Heart, Music2, Pause, Play, Trash2 } from 'lucide-react';
import { LazyPreview } from './LazyPreview';
import { getTranslations } from '../core/i18n';
import { formatDuration, formatRelativeDate } from '../core/storage';
import type { Language, LibraryResource, RecentEntry } from '../core/types';

interface FavoritesViewProps {
  language: Language;
  resources: LibraryResource[];
  favorites: string[];
  gifAutoplay: boolean;
  gifMaxSizeMb: number;
  playingId: string | null;
  isPlaying: boolean;
  onSelectPreset: (resource: LibraryResource) => void;
  onTogglePlay: (resource: LibraryResource) => void;
  onToggleFavorite: (resourceId: string) => void;
}

export function FavoritesView({
  language,
  resources,
  favorites,
  gifAutoplay,
  gifMaxSizeMb,
  playingId,
  isPlaying,
  onSelectPreset,
  onTogglePlay,
  onToggleFavorite,
}: FavoritesViewProps) {
  const t = getTranslations(language);
  const byId = new Map(resources.map((r) => [r.id, r]));
  const items = favorites
    .map((id) => byId.get(id))
    .filter((item): item is LibraryResource => Boolean(item));

  return (
    <div className="space-y-6 ct-animate-fade-up">
      <div>
        <h1 className="font-display text-2xl font-semibold text-white">{t.favorites.title}</h1>
        <p className="mt-1 text-sm text-zinc-400">{t.favorites.subtitle}</p>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#2A263E] bg-[#13111C]/60 px-6 py-12 text-center text-sm text-zinc-400">
          {t.favorites.empty}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#242035] bg-[#13111C] divide-y divide-[#201C30]">
          {items.map((item) => {
            const active = playingId === item.id && isPlaying;
            return (
              <div key={item.id} className="flex items-center gap-3.5 px-4 py-3 hover:bg-[#1A1727] transition-colors">
                {item.type === 'preset' ? (
                  <button
                    type="button"
                    onClick={() => onSelectPreset(item)}
                    className="shrink-0 overflow-hidden rounded-md"
                    aria-label={`Open ${item.name}`}
                  >
                    <LazyPreview
                      resource={item}
                      gifAutoplay={gifAutoplay}
                      gifMaxSizeMb={gifMaxSizeMb}
                      className="h-11 w-16"
                    />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onTogglePlay(item)}
                    aria-label={active ? `Pause ${item.name}` : `Play ${item.name}`}
                    className="flex h-11 w-16 shrink-0 items-center justify-center rounded-md bg-[#1F1B2E] text-violet-300 hover:bg-violet-600 hover:text-white transition-colors"
                  >
                    {active ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4" />}
                  </button>
                )}

                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => (item.type === 'preset' ? onSelectPreset(item) : onTogglePlay(item))}
                    className="block w-full truncate text-left text-sm font-medium text-white hover:text-violet-200"
                  >
                    {item.name}
                  </button>
                  <p className="mt-0.5 truncate text-xs text-zinc-400">
                    {item.type.toUpperCase()} · {item.category} · .{item.format}
                    {item.durationSec ? ` · ${formatDuration(item.durationSec)}` : ''}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleFavorite(item.id)}
                  aria-label={`Remove ${item.name} from favorites`}
                  className="rounded-lg p-2 text-violet-400 hover:bg-rose-500/10 hover:text-rose-300 transition-colors"
                >
                  <Heart className="h-4 w-4 fill-violet-400" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface RecentViewProps {
  language: Language;
  resources: LibraryResource[];
  recent: RecentEntry[];
  gifAutoplay: boolean;
  gifMaxSizeMb: number;
  onSelectPreset: (resource: LibraryResource) => void;
  onTogglePlay: (resource: LibraryResource) => void;
  onClearRecent: () => Promise<void>;
}

export function RecentView({
  language,
  resources,
  recent,
  gifAutoplay,
  gifMaxSizeMb,
  onSelectPreset,
  onTogglePlay,
  onClearRecent,
}: RecentViewProps) {
  const t = getTranslations(language);
  const byId = new Map(resources.map((r) => [r.id, r]));
  const items = recent
    .map((entry) => ({ entry, resource: byId.get(entry.resourceId) }))
    .filter((pair): pair is { entry: RecentEntry; resource: LibraryResource } => Boolean(pair.resource));

  return (
    <div className="space-y-6 ct-animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-white">{t.recent.title}</h1>
          <p className="mt-1 text-sm text-zinc-400">{t.recent.subtitle}</p>
        </div>

        {items.length > 0 && (
          <button
            type="button"
            onClick={onClearRecent}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2D2842] px-3 py-1.5 text-xs font-medium text-zinc-300 hover:border-rose-500/40 hover:text-rose-200 transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.recent.clear}</span>
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#2A263E] bg-[#13111C]/60 px-6 py-12 text-center text-sm text-zinc-400">
          {t.recent.empty}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#242035] bg-[#13111C] divide-y divide-[#201C30]">
          {items.map(({ entry, resource }) => (
            <button
              key={`${resource.id}-${entry.usedAt}`}
              type="button"
              onClick={() => (resource.type === 'preset' ? onSelectPreset(resource) : onTogglePlay(resource))}
              className="flex w-full items-center gap-3.5 px-4 py-3 text-left transition-colors hover:bg-[#1A1727]"
            >
              {resource.type === 'preset' ? (
                <LazyPreview
                  resource={resource}
                  gifAutoplay={gifAutoplay}
                  gifMaxSizeMb={gifMaxSizeMb}
                  className="h-11 w-16 shrink-0 rounded-md"
                />
              ) : (
                <div className="flex h-11 w-16 shrink-0 items-center justify-center rounded-md bg-[#1F1B2E] text-violet-300">
                  {resource.type === 'sfx' ? <AudioWaveform className="h-4 w-4" /> : <Music2 className="h-4 w-4" />}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-white">{resource.name}</span>
                <span className="mt-0.5 block truncate text-xs text-zinc-400">
                  {resource.category} · .{resource.format} · {entry.action}
                </span>
              </div>

              <span className="font-mono text-xs tabular-nums text-zinc-500 shrink-0">
                {formatRelativeDate(entry.usedAt, language)}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
