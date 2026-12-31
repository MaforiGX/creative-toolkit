import { Heart, Play } from 'lucide-react';
import { LazyPreview } from './LazyPreview';
import { getPrimaryPresetActionLabel } from '../services/adobeBridge';
import type { Language, LibraryResource } from '../core/types';

interface PresetCardProps {
  resource: LibraryResource;
  isFavorite: boolean;
  language: Language;
  gifAutoplay: boolean;
  gifMaxSizeMb: number;
  compact?: boolean;
  onSelect: (resource: LibraryResource) => void;
  onApply: (resource: LibraryResource) => void;
  onToggleFavorite: (resourceId: string) => void;
}

export function PresetCard({
  resource,
  isFavorite,
  language,
  gifAutoplay,
  gifMaxSizeMb,
  compact = false,
  onSelect,
  onApply,
  onToggleFavorite,
}: PresetCardProps) {
  const actionLabel = getPrimaryPresetActionLabel(resource.format, language);

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-[#242035] bg-[#13111C] transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-500/50 hover:shadow-[0_10px_28px_-14px_rgba(139,92,246,0.45)]">
      <div className="relative overflow-hidden bg-[#0E0C14]">
        <button
          type="button"
          onClick={() => onSelect(resource)}
          className="block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-500"
        >
          <LazyPreview
            resource={resource}
            gifAutoplay={gifAutoplay}
            gifMaxSizeMb={gifMaxSizeMb}
            className={`${compact ? 'aspect-[16/10]' : 'aspect-[4/3]'} w-full transition-transform duration-300 group-hover:scale-[1.03]`}
          />
        </button>

        {/* Subtle format badge */}
        <span className="pointer-events-none absolute bottom-1.5 left-1.5 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase tracking-wide text-zinc-200 backdrop-blur-sm">
          {resource.format}
        </span>

        {/* Top-right favorite toggle */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(resource.id);
          }}
          aria-label={isFavorite ? `Remove ${resource.name} from favorites` : `Add ${resource.name} to favorites`}
          className={`absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-md backdrop-blur-sm transition-all ${
            isFavorite
              ? 'bg-violet-600/90 text-white opacity-100'
              : 'bg-black/65 text-zinc-200 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-violet-600 hover:text-white'
          }`}
        >
          <Heart className={`h-3 w-3 ${isFavorite ? 'fill-white' : ''}`} aria-hidden="true" />
        </button>

        {/* Bottom-right one-click Apply / Import action */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onApply(resource);
          }}
          title={actionLabel}
          aria-label={`${actionLabel}: ${resource.name}`}
          className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 rounded-md bg-violet-600 px-2 py-1 text-[10px] font-semibold text-white shadow-lg opacity-0 transition-all duration-150 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-violet-500 active:scale-95"
        >
          <Play className="h-2.5 w-2.5 fill-white" aria-hidden="true" />
          <span>{actionLabel}</span>
        </button>
      </div>

      <button
        type="button"
        onClick={() => onSelect(resource)}
        className={`flex flex-1 flex-col justify-between text-left ${compact ? 'px-2.5 py-2' : 'px-3 py-2.5'}`}
      >
        <h3 className={`truncate font-display font-semibold text-white transition-colors group-hover:text-violet-200 ${compact ? 'text-[13px]' : 'text-sm'}`}>
          {resource.name}
        </h3>
        <p className="mt-0.5 truncate text-[11px] text-zinc-400">
          {resource.category}
          <span aria-hidden="true"> · </span>
          <span>{resource.application}</span>
        </p>
      </button>
    </article>
  );
}
