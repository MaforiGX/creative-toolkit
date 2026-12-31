import {
  AUDIO_EXTENSIONS,
  PREVIEW_IMAGE_EXTENSIONS,
  detectResourceType,
  diffLibraryIndex,
  getBaseName,
  getExtension,
  mergeMetadataWithFile,
} from '../core/library';
import { isPathInsideBase } from '../core/storage';
import type {
  AppSettings,
  FolderRole,
  LibraryFolder,
  LibraryResource,
  LibraryStatePayload,
  RecentEntry,
  ResourceMetadata,
  ScanProgress,
  SubtitleCue,
  WhisperAvailability,
  WhisperJobState,
  WhisperModel,
} from '../core/types';

/*
 * Zero-server in-process backend for Adobe CEP 9-12 panels.
 * Uses Adobe CEP's built-in Node.js runtime (--enable-nodejs --mixed-context).
 * Requires NO external Node.js install, NO npm install, NO localhost server, NO extra RAM.
 */

type CepRequire = <T = any>(id: string) => T;

interface CepGlobals {
  cep_node?: { require?: CepRequire };
  require?: CepRequire;
  cep?: {
    fs?: {
      showOpenDialogEx?: (
        allowMultipleSelection: boolean,
        chooseDirectory: boolean,
        title: string,
        initialPath?: string,
        fileTypes?: string[]
      ) => { err: number; data: string[] };
    };
  };
}

function getCepRequire(): CepRequire | null {
  if (typeof window === 'undefined') return null;
  const g = window as unknown as CepGlobals;
  if (typeof g.cep_node?.require === 'function') return g.cep_node.require;
  if (typeof g.require === 'function' && window.location?.protocol === 'file:') return g.require;
  return null;
}

export function hasCepNodeBackend(): boolean {
  const req = getCepRequire();
  if (!req) return false;
  try {
    const fs = req('fs');
    const path = req('path');
    return Boolean(fs?.existsSync && path?.resolve);
  } catch {
    return false;
  }
}

export function pickLocalFolder(title = 'Select folder'): string | null {
  if (typeof window === 'undefined') return null;
  const g = window as unknown as CepGlobals;
  if (typeof g.cep?.fs?.showOpenDialogEx !== 'function') return null;
  try {
    const res = g.cep.fs.showOpenDialogEx(false, true, title);
    if (res && res.err === 0 && Array.isArray(res.data) && res.data[0]) {
      return res.data[0];
    }
  } catch {
    // ignore
  }
  return null;
}

interface PersistedCepStore {
  folders: LibraryFolder[];
  resources: LibraryResource[];
  favorites: string[];
  recent: RecentEntry[];
  settings: AppSettings;
}

const DEFAULT_SETTINGS: AppSettings = {
  language: 'ru',
  onboardingCompleted: false,
  animationsEnabled: true,
  gifAutoplay: true,
  gifMaxSizeMb: 12,
  previewCacheLimitMb: 128,
  whisperModel: 'small',
  whisperDevice: 'auto',
  whisperLanguage: 'auto',
  lastScanAt: null,
};

function toFileUrl(filePath: string): string {
  const normalized = filePath.replace(/\\/g, '/');
  if (/^[A-Za-z]:\//.test(normalized)) {
    return `file:///${encodeURI(normalized)}`;
  }
  return `file://${encodeURI(normalized.startsWith('/') ? normalized : `/${normalized}`)}`;
}

function makeSimpleHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0') + input.length.toString(16);
}

function parseSrtToCues(srtText: string): SubtitleCue[] {
  const blocks = srtText.replace(/\r/g, '').trim().split(/\n\n+/);
  const cues: SubtitleCue[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const lines = blocks[i].split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) continue;
    const tIdx = lines.findIndex((l) => l.includes('-->'));
    if (tIdx === -1) continue;
    const m = /(\d{2}):(\d{2}):(\d{2})[,.](\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2})[,.](\d{3})/.exec(lines[tIdx]);
    if (!m) continue;
    const startSec = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000;
    const endSec = Number(m[5]) * 3600 + Number(m[6]) * 60 + Number(m[7]) + Number(m[8]) / 1000;
    const text = lines.slice(tIdx + 1).join(' ').trim();
    if (!text) continue;
    cues.push({ id: `cue-${i + 1}`, startSec: Number(startSec.toFixed(3)), endSec: Number(endSec.toFixed(3)), text });
  }
  return cues;
}

class LocalCepBackend {
  private scanProgress: ScanProgress = {
    scanning: false,
    phase: 'idle',
    foldersTotal: 0,
    foldersScanned: 0,
    filesFound: 0,
    filesProcessed: 0,
    added: 0,
    updated: 0,
    unchanged: 0,
    moved: 0,
    missing: 0,
    errors: [],
    startedAt: null,
    finishedAt: null,
  };

  private whisperProc: any = null;
  private whisperJob: WhisperJobState = {
    id: null,
    status: 'idle',
    progress: 0,
    stage: 'idle',
    fileName: null,
    model: 'small',
    language: 'auto',
    device: 'auto',
    detectedLanguage: null,
    cues: [],
    error: null,
    startedAt: null,
    finishedAt: null,
  };

  private getMods() {
    const req = getCepRequire();
    if (!req) throw new Error('CEP Node runtime is not available.');
    const fs = req('fs');
    const path = req('path');
    const os = req('os');
    const cp = req('child_process');
    const dataDir = path.join(os.homedir(), '.creative-toolkit');
    const stateFile = path.join(dataDir, 'library-index.json');
    const cacheDir = path.join(dataDir, 'preview-cache');
    const demoRoot = path.join(dataDir, 'demo-library');
    fs.mkdirSync(dataDir, { recursive: true });
    fs.mkdirSync(cacheDir, { recursive: true });
    return { fs, path, os, cp, dataDir, stateFile, cacheDir, demoRoot };
  }

  private loadStore(): PersistedCepStore {
    const { fs, stateFile } = this.getMods();
    if (fs.existsSync(stateFile)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
        return {
          folders: Array.isArray(parsed.folders) ? parsed.folders : [],
          resources: Array.isArray(parsed.resources) ? parsed.resources : [],
          favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
          recent: Array.isArray(parsed.recent) ? parsed.recent : [],
          settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
        };
      } catch {
        // fallback below
      }
    }
    return { folders: [], resources: [], favorites: [], recent: [], settings: { ...DEFAULT_SETTINGS } };
  }

  private saveStore(store: PersistedCepStore): void {
    const { fs, stateFile } = this.getMods();
    fs.writeFileSync(stateFile, JSON.stringify(store, null, 2), 'utf8');
  }

  private cacheSizeBytes(): number {
    const { fs, path, cacheDir } = this.getMods();
    if (!fs.existsSync(cacheDir)) return 0;
    let total = 0;
    for (const name of fs.readdirSync(cacheDir)) {
      try {
        const st = fs.statSync(path.join(cacheDir, name));
        if (st.isFile()) total += st.size;
      } catch {
        // ignore
      }
    }
    return total;
  }

  private buildPayload(store: PersistedCepStore): LibraryStatePayload {
    const { demoRoot } = this.getMods();
    return {
      folders: store.folders,
      resources: store.resources,
      favorites: store.favorites,
      recent: store.recent,
      settings: store.settings,
      scan: { ...this.scanProgress },
      demoRootPath: demoRoot,
      cacheSizeBytes: this.cacheSizeBytes(),
    };
  }

  private readWavDuration(filePath: string): number | null {
    const { fs } = this.getMods();
    try {
      if (getExtension(filePath) !== 'wav') return null;
      const fd = fs.openSync(filePath, 'r');
      try {
        const buf = (globalThis as any).Buffer.alloc(44);
        const bytesRead = fs.readSync(fd, buf, 0, 44, 0);
        if (bytesRead < 44) return null;
        if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') return null;
        const byteRate = buf.readUInt32LE(28);
        if (!byteRate) return null;
        const st = fs.fstatSync(fd);
        return Number((Math.max(0, st.size - 44) / byteRate).toFixed(2));
      } finally {
        fs.closeSync(fd);
      }
    } catch {
      return null;
    }
  }

  private ensureDemoSeed(): string {
    const { fs, path, demoRoot } = this.getMods();
    const presetsDir = path.join(demoRoot, 'presets');
    const sfxDir = path.join(demoRoot, 'sfx');
    const musicDir = path.join(demoRoot, 'music');
    fs.mkdirSync(presetsDir, { recursive: true });
    fs.mkdirSync(sfxDir, { recursive: true });
    fs.mkdirSync(musicDir, { recursive: true });

    const marker = path.join(demoRoot, '.seeded-v1');
    if (fs.existsSync(marker)) return demoRoot;

    const writeSampleWav = (target: string, durationSec: number, freq: number) => {
      const sr = 22050;
      const n = Math.floor(sr * durationSec);
      const BufferCtor = (globalThis as any).Buffer;
      const b = BufferCtor.alloc(44 + n * 2);
      b.write('RIFF', 0);
      b.writeUInt32LE(36 + n * 2, 4);
      b.write('WAVE', 8);
      b.write('fmt ', 12);
      b.writeUInt32LE(16, 16);
      b.writeUInt16LE(1, 20);
      b.writeUInt16LE(1, 22);
      b.writeUInt32LE(sr, 24);
      b.writeUInt32LE(sr * 2, 28);
      b.writeUInt16LE(2, 32);
      b.writeUInt16LE(16, 34);
      b.write('data', 36);
      b.writeUInt32LE(n * 2, 40);
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        const env = Math.sin((t / durationSec) * Math.PI);
        const s = Math.sin(2 * Math.PI * freq * t) * env * 0.4;
        b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 30000), 44 + i * 2);
      }
      fs.writeFileSync(target, b);
    };

    const shakeFile = path.join(presetsDir, 'Shakes', 'Smooth_Camera_Shake.ffx');
    fs.mkdirSync(path.dirname(shakeFile), { recursive: true });
    fs.writeFileSync(shakeFile, 'Creative Toolkit sample descriptor\n');
    fs.writeFileSync(
      shakeFile.replace(/\.ffx$/, '.json'),
      JSON.stringify(
        {
          name: 'Smooth Camera Shake',
          author: 'Creative Toolkit Studio',
          description: 'Плавная органичная тряска камеры.',
          category: 'Shakes',
          application: 'After Effects',
          format: 'ffx',
          tags: ['shake', 'camera'],
        },
        null,
        2
      )
    );

    const whooshFile = path.join(sfxDir, 'Soft_Whoosh.wav');
    writeSampleWav(whooshFile, 1.1, 220);

    const loopFile = path.join(musicDir, 'Calm_Pulse_Loop.wav');
    writeSampleWav(loopFile, 3.0, 146.83);

    fs.writeFileSync(marker, new Date().toISOString());
    return demoRoot;
  }

  private runScanInternal(store: PersistedCepStore, folderId?: string): void {
    const { fs, path } = this.getMods();
    const toScan = store.folders.filter((f) => f.enabled && (!folderId || f.id === folderId));
    const scannedIds = new Set(toScan.map((f) => f.id));

    this.scanProgress = {
      scanning: true,
      phase: 'indexing',
      foldersTotal: toScan.length,
      foldersScanned: 0,
      filesFound: 0,
      filesProcessed: 0,
      added: 0,
      updated: 0,
      unchanged: 0,
      moved: 0,
      missing: 0,
      errors: [],
      startedAt: new Date().toISOString(),
      finishedAt: null,
    };

    const discovered: LibraryResource[] = [];

    for (const folder of toScan) {
      const root = path.resolve(folder.path);
      if (!fs.existsSync(root)) {
        folder.status = 'missing';
        folder.lastError = 'Directory not found';
        this.scanProgress.errors.push({ path: folder.path, message: 'Directory not found' });
        this.scanProgress.foldersScanned++;
        continue;
      }

      const stack: string[] = [root];
      const visited = new Set<string>();
      while (stack.length > 0) {
        const dir = stack.pop()!;
        if (visited.has(dir)) continue;
        visited.add(dir);

        let entries: any[];
        try {
          entries = fs.readdirSync(dir, { withFileTypes: true });
        } catch (err) {
          this.scanProgress.errors.push({ path: dir, message: String(err) });
          continue;
        }

        for (const entry of entries) {
          if (entry.name.startsWith('.')) continue;
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            stack.push(full);
            continue;
          }
          if (!entry.isFile()) continue;

          const ext = getExtension(entry.name);
          const rel = path.relative(root, full);
          const type = detectResourceType(ext, rel, folder.role);
          if (!type) continue;

          try {
            const st = fs.statSync(full);
            const baseName = getBaseName(entry.name);
            const sidecarPath = path.join(dir, `${baseName}.json`);
            let metadata: ResourceMetadata | null = null;
            if (fs.existsSync(sidecarPath)) {
              try {
                const parsed = JSON.parse(fs.readFileSync(sidecarPath, 'utf8'));
                if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                  metadata = parsed as ResourceMetadata;
                }
              } catch {
                // ignore malformed json
              }
            }

            // Locate preview image confined inside folder
            let previewUrl: string | null = null;
            let previewKind: 'gif' | 'image' | 'none' = 'none';
            let previewSizeBytes: number | null = null;
            const candidates: string[] = [];
            if (metadata?.preview && typeof metadata.preview === 'string' && !metadata.preview.startsWith('http')) {
              candidates.push(path.resolve(dir, metadata.preview));
            }
            for (const pExt of ['gif', 'webp', 'png', 'jpg', 'jpeg']) {
              candidates.push(path.join(dir, `${baseName}.${pExt}`));
              candidates.push(path.join(dir, `${baseName}_preview.${pExt}`));
            }
            for (const cand of candidates) {
              const resolvedCand = path.resolve(cand);
              if (!isPathInsideBase(resolvedCand, root, path.sep)) continue;
              if (!PREVIEW_IMAGE_EXTENSIONS.has(getExtension(resolvedCand))) continue;
              if (fs.existsSync(resolvedCand)) {
                const pst = fs.statSync(resolvedCand);
                if (pst.isFile()) {
                  previewUrl = toFileUrl(resolvedCand);
                  previewKind = getExtension(resolvedCand) === 'gif' ? 'gif' : 'image';
                  previewSizeBytes = pst.size;
                  break;
                }
              }
            }

            const isAudio = AUDIO_EXTENSIONS.has(ext);
            discovered.push(
              mergeMetadataWithFile({
                id: makeSimpleHash(full),
                folderId: folder.id,
                filePath: full,
                relativePath: rel,
                fileName: entry.name,
                sizeBytes: st.size,
                mtimeMs: Math.round(st.mtimeMs),
                folderRole: folder.role,
                metadata,
                metadataPath: metadata ? sidecarPath : null,
                previewUrl,
                previewKind,
                previewSizeBytes,
                audioUrl: isAudio ? toFileUrl(full) : null,
                durationSec: isAudio ? this.readWavDuration(full) : null,
              })
            );
          } catch (err) {
            this.scanProgress.errors.push({ path: full, message: String(err) });
          }
        }
      }

      folder.status = 'ok';
      folder.lastError = null;
      folder.lastScannedAt = new Date().toISOString();
      this.scanProgress.foldersScanned++;
    }

    const diff = diffLibraryIndex(store.resources, discovered, scannedIds);
    store.resources = diff.resources;
    store.settings.lastScanAt = new Date().toISOString();
    this.saveStore(store);

    this.scanProgress = {
      ...this.scanProgress,
      scanning: false,
      phase: 'done',
      filesFound: discovered.length,
      filesProcessed: discovered.length,
      added: diff.added,
      updated: diff.updated,
      unchanged: diff.unchanged,
      moved: diff.moved,
      missing: diff.missing,
      finishedAt: new Date().toISOString(),
    };
  }

  async getState(): Promise<LibraryStatePayload> {
    return this.buildPayload(this.loadStore());
  }

  async addFolder(payload: { path: string; label?: string; role: FolderRole }): Promise<LibraryStatePayload> {
    const { fs, path } = this.getMods();
    const store = this.loadStore();
    const resolved = path.resolve(payload.path.trim());
    if (!store.folders.some((f) => path.resolve(f.path) === resolved)) {
      store.folders.push({
        id: `fld-${makeSimpleHash(resolved + Date.now())}`,
        path: resolved,
        label: payload.label?.trim() || path.basename(resolved) || resolved,
        role: payload.role,
        enabled: true,
        addedAt: new Date().toISOString(),
        lastScannedAt: null,
        status: fs.existsSync(resolved) ? 'ok' : 'missing',
        lastError: fs.existsSync(resolved) ? null : 'Directory not found',
      });
      this.saveStore(store);
    }
    return this.buildPayload(store);
  }

  async connectDemo(): Promise<LibraryStatePayload> {
    const { path } = this.getMods();
    const demoRoot = this.ensureDemoSeed();
    const store = this.loadStore();
    const entries: Array<{ sub: string; label: string; role: FolderRole }> = [
      { sub: 'presets', label: 'Demo Presets', role: 'presets' },
      { sub: 'sfx', label: 'Demo SFX', role: 'sfx' },
      { sub: 'music', label: 'Demo Music', role: 'music' },
    ];
    for (const item of entries) {
      const target = path.join(demoRoot, item.sub);
      if (!store.folders.some((f) => path.resolve(f.path) === path.resolve(target))) {
        store.folders.push({
          id: `fld-demo-${item.role}`,
          path: target,
          label: item.label,
          role: item.role,
          enabled: true,
          addedAt: new Date().toISOString(),
          lastScannedAt: null,
          status: 'ok',
          lastError: null,
        });
      }
    }
    this.runScanInternal(store);
    return this.buildPayload(store);
  }

  async toggleFolder(id: string, enabled: boolean): Promise<LibraryStatePayload> {
    const store = this.loadStore();
    const folder = store.folders.find((f) => f.id === id);
    if (folder) {
      folder.enabled = enabled;
      this.saveStore(store);
    }
    return this.buildPayload(store);
  }

  async removeFolder(id: string): Promise<LibraryStatePayload> {
    const store = this.loadStore();
    store.folders = store.folders.filter((f) => f.id !== id);
    const removedIds = new Set(store.resources.filter((r) => r.folderId === id).map((r) => r.id));
    store.resources = store.resources.filter((r) => r.folderId !== id);
    store.favorites = store.favorites.filter((fid) => !removedIds.has(fid));
    store.recent = store.recent.filter((e) => !removedIds.has(e.resourceId));
    this.saveStore(store);
    return this.buildPayload(store);
  }

  async scan(folderId?: string): Promise<LibraryStatePayload> {
    const store = this.loadStore();
    this.runScanInternal(store, folderId);
    return this.buildPayload(store);
  }

  async toggleFavorite(resourceId: string): Promise<{ favorites: string[] }> {
    const store = this.loadStore();
    const idx = store.favorites.indexOf(resourceId);
    if (idx === -1) store.favorites.unshift(resourceId);
    else store.favorites.splice(idx, 1);
    this.saveStore(store);
    return { favorites: store.favorites };
  }

  async recordRecent(entry: Omit<RecentEntry, 'usedAt'>): Promise<{ recent: RecentEntry[] }> {
    const store = this.loadStore();
    store.recent = [
      { ...entry, usedAt: new Date().toISOString() },
      ...store.recent.filter((r) => r.resourceId !== entry.resourceId),
    ].slice(0, 60);
    this.saveStore(store);
    return { recent: store.recent };
  }

  async clearRecent(): Promise<{ recent: RecentEntry[] }> {
    const store = this.loadStore();
    store.recent = [];
    this.saveStore(store);
    return { recent: [] };
  }

  async updateSettings(patch: Partial<AppSettings>): Promise<{ settings: AppSettings }> {
    const store = this.loadStore();
    store.settings = { ...store.settings, ...patch };
    this.saveStore(store);
    return { settings: store.settings };
  }

  async resetSettings(resetWelcome: boolean): Promise<{ settings: AppSettings }> {
    const store = this.loadStore();
    store.settings = {
      ...DEFAULT_SETTINGS,
      onboardingCompleted: resetWelcome ? false : store.settings.onboardingCompleted,
      lastScanAt: store.settings.lastScanAt,
    };
    this.saveStore(store);
    return { settings: store.settings };
  }

  async saveMetadata(resourceId: string, metadata: ResourceMetadata): Promise<LibraryStatePayload> {
    const { fs, path } = this.getMods();
    const store = this.loadStore();
    const resource = store.resources.find((r) => r.id === resourceId);
    const folder = resource ? store.folders.find((f) => f.id === resource.folderId) : null;
    if (!resource || !folder) throw new Error('Resource or folder not found.');
    const sidecarPath = path.join(path.dirname(path.resolve(resource.filePath)), `${resource.baseName}.json`);
    if (!isPathInsideBase(sidecarPath, path.resolve(folder.path), path.sep)) {
      throw new Error('Metadata path outside linked folder.');
    }
    fs.writeFileSync(sidecarPath, JSON.stringify({ ...metadata, format: resource.format }, null, 2), 'utf8');
    this.runScanInternal(store, folder.id);
    return this.buildPayload(store);
  }

  async clearCache(): Promise<{ cacheSizeBytes: number }> {
    const { fs, path, cacheDir } = this.getMods();
    if (fs.existsSync(cacheDir)) {
      for (const name of fs.readdirSync(cacheDir)) {
        try {
          fs.rmSync(path.join(cacheDir, name), { recursive: true, force: true });
        } catch {
          // ignore
        }
      }
    }
    return { cacheSizeBytes: this.cacheSizeBytes() };
  }

  private probe(cmd: string, args: string[]): Promise<boolean> {
    const { cp } = this.getMods();
    return new Promise((resolve) => {
      cp.execFile(cmd, args, { timeout: 3500 }, (err: unknown) => resolve(!err));
    });
  }

  async whisperStatus(): Promise<WhisperAvailability> {
    const hasCuda = await this.probe('nvidia-smi', ['--query-gpu=name', '--format=csv,noheader']);
    const hasWhisper = await this.probe('whisper', ['--help']);
    if (hasWhisper) {
      return {
        installed: true,
        binaryPath: 'whisper',
        mode: 'python-whisper',
        gpuAvailable: hasCuda,
        gpuBackend: hasCuda ? 'cuda' : 'none',
        installedModels: [],
        version: 'OpenAI Whisper CLI',
        message: 'Локальный Whisper обнаружен и готов к работе.',
      };
    }
    return {
      installed: false,
      binaryPath: null,
      mode: 'unavailable',
      gpuAvailable: hasCuda,
      gpuBackend: hasCuda ? 'cuda' : 'none',
      installedModels: [],
      version: null,
      message: 'Whisper не найден. Для автосубтитров установите Python + openai-whisper + ffmpeg (см. README.md).',
    };
  }

  async getWhisperJob(): Promise<WhisperJobState> {
    return { ...this.whisperJob, cues: [...this.whisperJob.cues] };
  }

  async startWhisper(payload: {
    mediaPath: string;
    model: WhisperModel;
    language: string;
    device: string;
  }): Promise<WhisperJobState> {
    const { fs, path, os, cp } = this.getMods();
    const status = await this.whisperStatus();
    if (!status.installed || !status.binaryPath) {
      this.whisperJob = {
        ...this.whisperJob,
        id: `job-${Date.now()}`,
        status: 'error',
        error: status.message,
        finishedAt: new Date().toISOString(),
      };
      return this.getWhisperJob();
    }
    const resolved = path.resolve(payload.mediaPath);
    if (!fs.existsSync(resolved)) throw new Error('Media file not found.');
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ct-whisper-'));
    const allowedModels = new Set(['tiny', 'base', 'small', 'medium', 'large-v3']);
    const args = [resolved, '--model', allowedModels.has(payload.model) ? payload.model : 'small', '--output_format', 'srt', '--output_dir', outDir];
    if (payload.language && payload.language !== 'auto' && /^[a-z]{2}$/.test(payload.language)) {
      args.push('--language', payload.language);
    }
    if (payload.device === 'cpu' || payload.device === 'cuda' || payload.device === 'mps') {
      args.push('--device', payload.device);
    }

    this.whisperJob = {
      id: `job-${Date.now()}`,
      status: 'running',
      progress: 10,
      stage: 'transcribing',
      fileName: path.basename(resolved),
      model: payload.model,
      language: payload.language,
      device: payload.device,
      detectedLanguage: null,
      cues: [],
      error: null,
      startedAt: new Date().toISOString(),
      finishedAt: null,
    };

    const proc = cp.spawn(status.binaryPath, args, { shell: false });
    this.whisperProc = proc;
    proc.on('close', (code: number) => {
      this.whisperProc = null;
      if (this.whisperJob.status === 'cancelled') {
        fs.rmSync(outDir, { recursive: true, force: true });
        return;
      }
      if (code !== 0) {
        this.whisperJob.status = 'error';
        this.whisperJob.error = `Whisper exited with code ${code}`;
      } else {
        const base = path.basename(resolved, path.extname(resolved));
        const srtFile = path.join(outDir, `${base}.srt`);
        this.whisperJob.cues = fs.existsSync(srtFile) ? parseSrtToCues(fs.readFileSync(srtFile, 'utf8')) : [];
        this.whisperJob.status = 'completed';
        this.whisperJob.progress = 100;
      }
      this.whisperJob.finishedAt = new Date().toISOString();
      fs.rmSync(outDir, { recursive: true, force: true });
    });
    return this.getWhisperJob();
  }

  async cancelWhisper(): Promise<WhisperJobState> {
    if (this.whisperProc) {
      this.whisperJob.status = 'cancelled';
      this.whisperProc.kill('SIGTERM');
      this.whisperProc = null;
    }
    return this.getWhisperJob();
  }
}

export const localCepBackend = new LocalCepBackend();
