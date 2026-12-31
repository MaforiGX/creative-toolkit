import { Pause, Play, Volume2, X } from 'lucide-react';
import { formatDuration } from '../core/storage';
import type { LibraryResource } from '../core/types';

interface AudioPlayerBarProps {
  track: LibraryResource | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  onTogglePlay: () => void;
  onSeek: (timeSec: number) => void;
  onClose: () => void;
}

export function AudioPlayerBar({
  track,
  isPlaying,
  currentTime,
  duration,
  onTogglePlay,
  onSeek,
  onClose,
}: AudioPlayerBarProps) {
  if (!track) return null;
  const total = duration > 0 ? duration : track.durationSec ?? 0;
  const progressPct = total > 0 ? Math.min(100, (currentTime / total) * 100) : 0;

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#28243B] bg-[#110F1A]/95 backdrop-blur-md px-4 py-2.5">
      <div className="mx-auto flex max-w-6xl items-center gap-3.5">
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? `Pause ${track.name}` : `Play ${track.name}`}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-600 text-white hover:bg-violet-500 transition-colors"
        >
          {isPlaying ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="ml-0.5 h-4 w-4" aria-hidden="true" />}
        </button>

        <div className="min-w-0 w-36 sm:w-52 shrink-0">
          <p className="truncate text-sm font-medium text-white">{track.name}</p>
          <p className="truncate text-[11px] text-zinc-400">
            {track.type.toUpperCase()} · {track.author ?? track.category}
          </p>
        </div>

        <div className="hidden sm:flex flex-1 items-center gap-2.5">
          <span className="font-mono text-[11px] tabular-nums text-zinc-400 w-9 text-right">
            {formatDuration(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={total || 1}
            step={0.05}
            value={Math.min(currentTime, total || 1)}
            onChange={(e) => onSeek(Number(e.target.value))}
            aria-label="Seek audio position"
            className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-[#262238] accent-violet-500"
          />
          <span className="font-mono text-[11px] tabular-nums text-zinc-400 w-9">
            {formatDuration(total)}
          </span>
        </div>

        <div className="sm:hidden flex-1 h-1 rounded-full bg-[#262238] overflow-hidden">
          <div className="h-full bg-violet-500" style={{ width: `${progressPct}%` }} />
        </div>

        <Volume2 className="hidden md:block h-4 w-4 text-zinc-500 shrink-0" aria-hidden="true" />

        <button
          type="button"
          onClick={onClose}
          aria-label="Close audio player"
          className="rounded-lg p-1.5 text-zinc-500 hover:bg-[#1E1A2D] hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
