export type Language = 'ru' | 'en';

export type NavSection =
  | 'home'
  | 'presets'
  | 'sfx'
  | 'music'
  | 'subtitles'
  | 'favorites'
  | 'recent'
  | 'library'
  | 'search'
  | 'settings';

export type ResourceType = 'preset' | 'sfx' | 'music';

export type AdobeApp = 'After Effects' | 'Premiere Pro' | 'Both';

export type PresetCategory =
  | 'Shakes'
  | 'Text'
  | 'Transitions'
  | 'Color Correction'
  | 'LUTs'
  | 'Glitch & Distortion'
  | 'Zoom & Blur'
  | 'Motion Graphics'
  | 'Cinematic'
  | 'Other';

export const PRESET_CATEGORIES: PresetCategory[] = [
  'Shakes',
  'Text',
  'Transitions',
  'Color Correction',
  'LUTs',
  'Glitch & Distortion',
  'Zoom & Blur',
  'Motion Graphics',
  'Cinematic',
  'Other',
];

export type FolderRole = 'presets' | 'sfx' | 'music' | 'custom';

export interface LibraryFolder {
  id: string;
  path: string;
  label: string;
  role: FolderRole;
  enabled: boolean;
  addedAt: string;
  lastScannedAt: string | null;
  status: 'ok' | 'missing' | 'error';
  lastError?: string | null;
}

export interface ResourceMetadata {
  name?: string;
  author?: string;
  description?: string;
  category?: string;
  application?: AdobeApp;
  format?: string;
  preview?: string;
  tags?: string[];
  bpm?: number;
  genre?: string;
  durationSec?: number;
}

export interface LibraryResource {
  id: string;
  folderId: string;
  filePath: string;
  relativePath: string;
  fileName: string;
  baseName: string;
  format: string;
  type: ResourceType;
  category: string;
  application: AdobeApp;
  name: string;
  author: string | null;
  description: string | null;
  genre: string | null;
  bpm: number | null;
  durationSec: number | null;
  tags: string[];
  sizeBytes: number;
  mtimeMs: number;
  fingerprint: string;
  previewUrl: string | null;
  previewKind: 'gif' | 'image' | 'none';
  previewSizeBytes: number | null;
  audioUrl: string | null;
  metadataPath: string | null;
  hasMetadataFile: boolean;
  status: 'available' | 'missing' | 'moved';
  previousPath?: string | null;
}

export interface ScanProgress {
  scanning: boolean;
  phase: 'idle' | 'discovering' | 'indexing' | 'done' | 'error';
  foldersTotal: number;
  foldersScanned: number;
  filesFound: number;
  filesProcessed: number;
  added: number;
  updated: number;
  unchanged: number;
  moved: number;
  missing: number;
  errors: Array<{ path: string; message: string }>;
  startedAt: string | null;
  finishedAt: string | null;
}

export interface RecentEntry {
  resourceId: string;
  usedAt: string;
  action: 'applied' | 'imported' | 'played';
  host?: 'after-effects' | 'premiere-pro' | 'standalone';
}

export interface AppSettings {
  language: Language;
  onboardingCompleted: boolean;
  animationsEnabled: boolean;
  gifAutoplay: boolean;
  gifMaxSizeMb: number;
  previewCacheLimitMb: number;
  whisperModel: WhisperModel;
  whisperDevice: 'auto' | 'cpu' | 'cuda' | 'mps';
  whisperLanguage: string;
  lastScanAt: string | null;
}

export type WhisperModel = 'tiny' | 'base' | 'small' | 'medium' | 'large-v3';

export interface SubtitleCue {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
}

export interface SubtitleStyle {
  fontFamily: string;
  fontSize: number;
  textColor: string;
  backgroundColor: string;
  backgroundOpacity: number;
  position: 'bottom' | 'center' | 'top';
  outline: boolean;
  bold: boolean;
}

export interface WhisperAvailability {
  installed: boolean;
  binaryPath: string | null;
  mode: 'whisper-cli' | 'python-whisper' | 'faster-whisper' | 'unavailable';
  gpuAvailable: boolean;
  gpuBackend: 'cuda' | 'mps' | 'none';
  installedModels: string[];
  version: string | null;
  message: string;
}

export interface WhisperJobState {
  id: string | null;
  status: 'idle' | 'running' | 'cancelled' | 'completed' | 'error';
  progress: number;
  stage: string;
  fileName: string | null;
  model: WhisperModel;
  language: string;
  device: string;
  detectedLanguage: string | null;
  cues: SubtitleCue[];
  error: string | null;
  startedAt: string | null;
  finishedAt: string | null;
}

export interface LibraryStatePayload {
  folders: LibraryFolder[];
  resources: LibraryResource[];
  favorites: string[];
  recent: RecentEntry[];
  settings: AppSettings;
  scan: ScanProgress;
  demoRootPath: string;
  cacheSizeBytes: number;
}
