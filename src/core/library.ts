import type {
  AdobeApp,
  FolderRole,
  LibraryResource,
  PresetCategory,
  ResourceMetadata,
  ResourceType,
} from './types';

export const PRESET_EXTENSIONS = new Set(['ffx', 'prfpset', 'mogrt', 'cube', '3dl', 'look']);
export const AUDIO_EXTENSIONS = new Set(['wav', 'mp3', 'aiff', 'aif', 'm4a', 'ogg', 'flac']);
export const PREVIEW_IMAGE_EXTENSIONS = new Set(['gif', 'png', 'jpg', 'jpeg', 'webp']);

const CATEGORY_KEYWORDS: Array<{ category: PresetCategory; words: string[] }> = [
  { category: 'Shakes', words: ['shake', 'camera shake', 'handheld', 'jitter', 'impact', 'bounce', 'quake', 'шейк', 'тряск'] },
  { category: 'LUTs', words: ['lut', 'cube', '3dl', 'rec709', 'logc', 'slog', 'kodak', 'fuji'] },
  { category: 'Color Correction', words: ['color', 'grade', 'grading', 'lumetri', 'contrast', 'exposure', 'teal', 'warm', 'cold', 'цвет', 'коррекц'] },
  { category: 'Glitch & Distortion', words: ['glitch', 'distortion', 'vhs', 'chromatic', 'rgb', 'scanline', 'warp', 'ripple', 'глитч', 'искаж'] },
  { category: 'Zoom & Blur', words: ['zoom', 'blur', 'radial', 'directional', 'motion blur', 'bokeh', 'defocus', 'зум', 'блюр', 'размыт'] },
  { category: 'Transitions', words: ['transition', 'wipe', 'whip', 'slide', 'dissolve', 'fade', 'prism', 'light leak', 'flash', 'переход'] },
  { category: 'Text', words: ['text', 'title', 'type', 'caption', 'subtitle', 'lower third', 'typography', 'kinetic', 'текст', 'титр'] },
  { category: 'Motion Graphics', words: ['motion', 'mogrt', 'graphic', 'shape', 'badge', 'callout', 'intro', 'logo', 'моушн', 'плашк'] },
  { category: 'Cinematic', words: ['cinematic', 'cinema', 'film', 'anamorphic', 'halation', 'grain', 'letterbox', 'moody', 'кино', 'фильм'] },
];

const SFX_CATEGORIES: Array<{ category: string; words: string[] }> = [
  { category: 'Whoosh', words: ['whoosh', 'swoosh', 'swish', 'wind', 'pass'] },
  { category: 'Impact', words: ['hit', 'impact', 'boom', 'slam', 'thud', 'drop', 'sub'] },
  { category: 'Riser', words: ['riser', 'sweep', 'tension', 'build', 'swell'] },
  { category: 'UI & Click', words: ['click', 'pop', 'beep', 'ui', 'glitch', 'type', 'tick', 'snap', 'shutter'] },
  { category: 'Ambience', words: ['ambience', 'ambient', 'rain', 'room', 'city', 'forest', 'noise', 'drone'] },
];

const MUSIC_GENRES: Array<{ genre: string; words: string[] }> = [
  { genre: 'Electronic', words: ['electronic', 'synth', 'edm', 'pulse', 'techno', 'house', 'cyber'] },
  { genre: 'Cinematic', words: ['cinematic', 'orchestral', 'trailer', 'epic', 'score', 'strings', 'piano'] },
  { genre: 'Lo-Fi', words: ['lofi', 'lo-fi', 'chill', 'study', 'tape', 'warm beat'] },
  { genre: 'Hip-Hop', words: ['hip-hop', 'hiphop', 'trap', 'boom bap', 'beat', 'bass'] },
  { genre: 'Ambient', words: ['ambient', 'atmosphere', 'pad', 'drone', 'calm', 'minimal'] },
];

export function getExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  if (idx === -1 || idx === fileName.length - 1) return '';
  return fileName.slice(idx + 1).toLowerCase();
}

export function getBaseName(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  return idx === -1 ? fileName : fileName.slice(0, idx);
}

export function humanizeFileName(fileName: string): string {
  return getBaseName(fileName)
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function detectResourceType(ext: string, relativePath: string, folderRole: FolderRole): ResourceType | null {
  const cleanExt = ext.toLowerCase();
  if (PRESET_EXTENSIONS.has(cleanExt)) return 'preset';
  if (!AUDIO_EXTENSIONS.has(cleanExt)) return null;

  if (folderRole === 'sfx') return 'sfx';
  if (folderRole === 'music') return 'music';

  const normalized = relativePath.toLowerCase();
  if (/(^|[\\/])(sfx|sound[\s_-]?effects?|fx|whoosh|impacts?|foley)([\\/]|$)/.test(normalized)) {
    return 'sfx';
  }
  if (/(^|[\\/])(music|tracks?|soundtrack|bgm|songs?|beats?|score)([\\/]|$)/.test(normalized)) {
    return 'music';
  }
  // Short keywords in filenames can help mixed folders
  if (/\b(whoosh|swoosh|hit|impact|riser|click|boom|shutter|glitch|pop)\b/.test(normalized)) {
    return 'sfx';
  }
  return 'music';
}

export function inferAdobeApp(ext: string, metaApp?: string): AdobeApp {
  if (metaApp === 'After Effects' || metaApp === 'Premiere Pro' || metaApp === 'Both') {
    return metaApp;
  }
  const cleanExt = ext.toLowerCase();
  if (cleanExt === 'ffx') return 'After Effects';
  if (cleanExt === 'prfpset') return 'Premiere Pro';
  if (cleanExt === 'mogrt' || cleanExt === 'cube' || cleanExt === '3dl' || cleanExt === 'look') return 'Both';
  return 'Both';
}

export function classifyPresetCategory(text: string, ext: string): PresetCategory {
  const normalized = text.toLowerCase();
  if (ext === 'cube' || ext === '3dl' || ext === 'look') return 'LUTs';
  for (const rule of CATEGORY_KEYWORDS) {
    if (rule.words.some((w) => normalized.includes(w))) {
      return rule.category;
    }
  }
  return 'Other';
}

export function classifyAudioCategory(text: string, type: 'sfx' | 'music'): string {
  const normalized = text.toLowerCase();
  if (type === 'sfx') {
    for (const rule of SFX_CATEGORIES) {
      if (rule.words.some((w) => normalized.includes(w))) {
        return rule.category;
      }
    }
    return 'General';
  }
  for (const rule of MUSIC_GENRES) {
    if (rule.words.some((w) => normalized.includes(w))) {
      return rule.genre;
    }
  }
  return 'Other';
}

export function buildResourceFingerprint(sizeBytes: number, baseName: string, format: string): string {
  return `${format.toLowerCase()}:${sizeBytes}:${baseName.toLowerCase().trim()}`;
}

export function mergeMetadataWithFile(params: {
  id: string;
  folderId: string;
  filePath: string;
  relativePath: string;
  fileName: string;
  sizeBytes: number;
  mtimeMs: number;
  folderRole: FolderRole;
  metadata?: ResourceMetadata | null;
  metadataPath?: string | null;
  previewUrl?: string | null;
  previewKind?: 'gif' | 'image' | 'none';
  previewSizeBytes?: number | null;
  audioUrl?: string | null;
  durationSec?: number | null;
}): LibraryResource {
  const format = getExtension(params.fileName);
  const baseName = getBaseName(params.fileName);
  const type = detectResourceType(format, params.relativePath, params.folderRole) ?? 'preset';
  const meta = params.metadata ?? null;
  const searchSource = `${params.relativePath} ${meta?.name ?? ''} ${meta?.category ?? ''} ${(meta?.tags ?? []).join(' ')}`;

  const category =
    meta?.category && meta.category.trim().length > 0
      ? meta.category.trim()
      : type === 'preset'
        ? classifyPresetCategory(searchSource, format)
        : classifyAudioCategory(searchSource, type);

  const displayName =
    meta?.name && meta.name.trim().length > 0 ? meta.name.trim() : humanizeFileName(params.fileName);

  const author = meta?.author && meta.author.trim().length > 0 ? meta.author.trim() : null;
  const description =
    meta?.description && meta.description.trim().length > 0 ? meta.description.trim() : null;
  const genre =
    meta?.genre && meta.genre.trim().length > 0
      ? meta.genre.trim()
      : type === 'music'
        ? category
        : null;
  const bpm = typeof meta?.bpm === 'number' && Number.isFinite(meta.bpm) && meta.bpm > 0 ? Math.round(meta.bpm) : null;
  const durationSec =
    typeof meta?.durationSec === 'number' && Number.isFinite(meta.durationSec) && meta.durationSec > 0
      ? meta.durationSec
      : typeof params.durationSec === 'number' && Number.isFinite(params.durationSec) && params.durationSec > 0
        ? params.durationSec
        : null;

  const tags = Array.isArray(meta?.tags)
    ? meta.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0).map((t) => t.trim())
    : [];

  return {
    id: params.id,
    folderId: params.folderId,
    filePath: params.filePath,
    relativePath: params.relativePath,
    fileName: params.fileName,
    baseName,
    format,
    type,
    category,
    application: inferAdobeApp(format, meta?.application),
    name: displayName,
    author,
    description,
    genre,
    bpm,
    durationSec,
    tags,
    sizeBytes: params.sizeBytes,
    mtimeMs: params.mtimeMs,
    fingerprint: buildResourceFingerprint(params.sizeBytes, baseName, format),
    previewUrl: params.previewUrl ?? null,
    previewKind: params.previewKind ?? 'none',
    previewSizeBytes: params.previewSizeBytes ?? null,
    audioUrl: params.audioUrl ?? null,
    metadataPath: params.metadataPath ?? null,
    hasMetadataFile: Boolean(meta),
    status: 'available',
  };
}

export interface IndexDiffResult {
  resources: LibraryResource[];
  added: number;
  updated: number;
  unchanged: number;
  moved: number;
  missing: number;
}

/**
 * Reconciles a previous library index with newly discovered resources from enabled folders.
 * Detects moved files (same fingerprint, new path) and missing files without ever deleting user originals.
 */
export function diffLibraryIndex(
  previous: LibraryResource[],
  discovered: LibraryResource[],
  scannedFolderIds: Set<string>
): IndexDiffResult {
  const prevByPath = new Map<string, LibraryResource>();
  const keptUntouched: LibraryResource[] = [];

  for (const item of previous) {
    if (scannedFolderIds.has(item.folderId)) {
      prevByPath.set(item.filePath, item);
    } else {
      keptUntouched.push(item);
    }
  }

  const seenPaths = new Set<string>();
  const resultForScanned: LibraryResource[] = [];
  let added = 0;
  let updated = 0;
  let unchanged = 0;
  let moved = 0;

  const missingCandidatesByFingerprint = new Map<string, LibraryResource[]>();
  const discoveredPaths = new Set(discovered.map((d) => d.filePath));
  for (const oldItem of prevByPath.values()) {
    if (!discoveredPaths.has(oldItem.filePath) && oldItem.status !== 'missing') {
      const list = missingCandidatesByFingerprint.get(oldItem.fingerprint) ?? [];
      list.push(oldItem);
      missingCandidatesByFingerprint.set(oldItem.fingerprint, list);
    }
  }

  const claimedMovedIds = new Set<string>();

  for (const item of discovered) {
    if (seenPaths.has(item.filePath)) continue;
    seenPaths.add(item.filePath);

    const existing = prevByPath.get(item.filePath);
    if (existing) {
      const changed =
        existing.mtimeMs !== item.mtimeMs ||
        existing.sizeBytes !== item.sizeBytes ||
        existing.hasMetadataFile !== item.hasMetadataFile ||
        existing.previewUrl !== item.previewUrl ||
        existing.name !== item.name ||
        existing.category !== item.category ||
        existing.author !== item.author;

      if (changed) {
        updated++;
        resultForScanned.push({ ...item, id: existing.id, status: 'available' });
      } else {
        unchanged++;
        resultForScanned.push({ ...existing, status: 'available' });
      }
      continue;
    }

    const movePool = missingCandidatesByFingerprint.get(item.fingerprint) ?? [];
    const matchedOld = movePool.find((c) => !claimedMovedIds.has(c.id));
    if (matchedOld) {
      claimedMovedIds.add(matchedOld.id);
      moved++;
      resultForScanned.push({
        ...item,
        id: matchedOld.id,
        status: 'moved',
        previousPath: matchedOld.filePath,
      });
    } else {
      added++;
      resultForScanned.push({ ...item, status: 'available' });
    }
  }

  let missing = 0;
  for (const oldItem of prevByPath.values()) {
    if (!seenPaths.has(oldItem.filePath) && !claimedMovedIds.has(oldItem.id)) {
      missing++;
      resultForScanned.push({ ...oldItem, status: 'missing' });
    }
  }

  return {
    resources: [...keptUntouched, ...resultForScanned],
    added,
    updated,
    unchanged,
    moved,
    missing,
  };
}
