import { useEffect, useRef, useState } from 'react';
import { FileCode2, Film, ImageOff, Sparkles, SlidersHorizontal, Type, Zap } from 'lucide-react';
import { previewManager } from '../services/previewManager';
import { isSafeMediaUrl } from '../core/storage';
import type { LibraryResource } from '../core/types';

interface LazyPreviewProps {
  resource: LibraryResource;
  gifAutoplay: boolean;
  gifMaxSizeMb: number;
  className?: string;
  forceActive?: boolean;
}

function CategoryGlyph({ category }: { category: string }) {
  const lower = category.toLowerCase();
  if (lower.includes('shake') || lower.includes('glitch')) return <Zap className="w-6 h-6 text-violet-300/80" />;
  if (lower.includes('text')) return <Type className="w-6 h-6 text-violet-300/80" />;
  if (lower.includes('lut') || lower.includes('color')) return <SlidersHorizontal className="w-6 h-6 text-violet-300/80" />;
  if (lower.includes('cinematic') || lower.includes('transition')) return <Film className="w-6 h-6 text-violet-300/80" />;
  if (lower.includes('motion')) return <Sparkles className="w-6 h-6 text-violet-300/80" />;
  return <FileCode2 className="w-6 h-6 text-violet-300/80" />;
}

export function LazyPreview({
  resource,
  gifAutoplay,
  gifMaxSizeMb,
  className = '',
  forceActive = false,
}: LazyPreviewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(forceActive);
  const [hovered, setHovered] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const isFileRuntime = typeof window !== 'undefined' && window.location?.protocol === 'file:';
  const safeUrl = isSafeMediaUrl(resource.previewUrl, isFileRuntime) ? resource.previewUrl : null;
  const isGif = resource.previewKind === 'gif';
  const exceedsGifLimit = isGif && !previewManager.isWithinGifLimit(resource.previewSizeBytes, gifMaxSizeMb);

  useEffect(() => {
    if (forceActive) {
      setInView(true);
      return;
    }
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setInView(true);
          } else {
            setInView(false);
            if (safeUrl) {
              previewManager.release(safeUrl);
            }
          }
        }
      },
      { rootMargin: '120px' }
    );

    observer.observe(node);
    return () => {
      observer.disconnect();
      if (safeUrl) {
        previewManager.release(safeUrl);
      }
    };
  }, [forceActive, safeUrl]);

  useEffect(() => {
    setLoadError(false);
  }, [safeUrl]);

  const shouldRenderImage =
    Boolean(safeUrl) &&
    !loadError &&
    !exceedsGifLimit &&
    inView &&
    (!isGif || gifAutoplay || hovered || forceActive);

  return (
    <div
      ref={containerRef}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`relative overflow-hidden bg-[#171422] ${className}`}
    >
      {shouldRenderImage && safeUrl ? (
        <img
          src={safeUrl}
          alt={resource.name}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => previewManager.touch(safeUrl, resource.previewSizeBytes ?? 0)}
          onError={() => setLoadError(true)}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#1C172C] via-[#13101D] to-[#0E0C15] p-4 text-center">
          {loadError ? (
            <>
              <ImageOff className="w-5 h-5 text-rose-300/80" />
              <span className="text-[11px] font-medium text-rose-200/80">Превью повреждено</span>
            </>
          ) : exceedsGifLimit ? (
            <>
              <Film className="w-5 h-5 text-amber-300/80" />
              <span className="text-[11px] font-medium text-amber-200/80">
                GIF &gt; {gifMaxSizeMb} MB
              </span>
            </>
          ) : (
            <>
              <CategoryGlyph category={resource.category} />
              <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                .{resource.format}
              </span>
            </>
          )}
        </div>
      )}

      {/* Subtle bottom scrim only for format readability when media is present */}
      {shouldRenderImage && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#0B0A10]/70 to-transparent" />
      )}
    </div>
  );
}
