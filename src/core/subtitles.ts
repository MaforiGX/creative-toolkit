import type { SubtitleCue, SubtitleStyle } from './types';

export const DEFAULT_SUBTITLE_STYLE: SubtitleStyle = {
  fontFamily: 'DM Sans',
  fontSize: 32,
  textColor: '#F5F3FF',
  backgroundColor: '#0B0A10',
  backgroundOpacity: 0.72,
  position: 'bottom',
  outline: true,
  bold: false,
};

function pad(num: number, width = 2): string {
  return String(Math.floor(Math.max(0, num))).padStart(width, '0');
}

export function formatSrtTime(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  if (ms === 1000) {
    return formatSrtTime(Math.floor(safe) + 1);
  }
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)},${pad(ms, 3)}`;
}

export function formatVttTime(seconds: number): string {
  return formatSrtTime(seconds).replace(',', '.');
}

export function formatShortTime(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe - Math.floor(safe)) * 10);
  return `${pad(mins)}:${pad(secs)}.${tenths}`;
}

export function parseTimecode(input: string): number | null {
  const trimmed = input.trim();
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?(?:[.,](\d{1,3}))?$/.exec(trimmed);
  if (!match) return null;
  const hasHours = typeof match[3] !== 'undefined';
  const hrs = hasHours ? Number(match[1]) : 0;
  const mins = hasHours ? Number(match[2]) : Number(match[1]);
  const secs = hasHours ? Number(match[3]) : Number(match[2]);
  const msStr = match[4] ?? '0';
  const ms = Number(msStr.padEnd(3, '0'));
  if (mins >= 60 || secs >= 60) return null;
  return hrs * 3600 + mins * 60 + secs + ms / 1000;
}

export function normalizeCues(cues: SubtitleCue[]): SubtitleCue[] {
  return [...cues]
    .map((cue) => {
      const startSec = Math.max(0, Number.isFinite(cue.startSec) ? cue.startSec : 0);
      const rawEnd = Number.isFinite(cue.endSec) ? cue.endSec : startSec + 1;
      const endSec = rawEnd <= startSec ? startSec + 0.5 : rawEnd;
      return {
        ...cue,
        startSec: Number(startSec.toFixed(3)),
        endSec: Number(endSec.toFixed(3)),
        text: cue.text.trim(),
      };
    })
    .sort((a, b) => a.startSec - b.startSec);
}

export function exportSrt(cues: SubtitleCue[]): string {
  const sorted = normalizeCues(cues).filter((c) => c.text.length > 0);
  return sorted
    .map((cue, idx) => `${idx + 1}\n${formatSrtTime(cue.startSec)} --> ${formatSrtTime(cue.endSec)}\n${cue.text}`)
    .join('\n\n')
    .concat(sorted.length > 0 ? '\n' : '');
}

export function exportVtt(cues: SubtitleCue[]): string {
  const sorted = normalizeCues(cues).filter((c) => c.text.length > 0);
  const body = sorted
    .map((cue) => `${formatVttTime(cue.startSec)} --> ${formatVttTime(cue.endSec)}\n${cue.text}`)
    .join('\n\n');
  return body ? `WEBVTT\n\n${body}\n` : 'WEBVTT\n';
}

export function exportSubtitleJson(cues: SubtitleCue[], style: SubtitleStyle, language: string): string {
  return JSON.stringify(
    {
      format: 'creative-toolkit-subtitles',
      version: 1,
      language,
      style,
      cues: normalizeCues(cues),
    },
    null,
    2
  );
}

export function shiftCueTimestamps(cues: SubtitleCue[], deltaSec: number): SubtitleCue[] {
  return normalizeCues(
    cues.map((cue) => ({
      ...cue,
      startSec: Math.max(0, cue.startSec + deltaSec),
      endSec: Math.max(0.5, cue.endSec + deltaSec),
    }))
  );
}
