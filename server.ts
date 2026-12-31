import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createServer as createViteServer } from 'vite';
import { diffLibraryIndex } from './src/core/library';
import { isPathInsideBase } from './src/core/storage';
import type {
  AppSettings,
  FolderRole,
  LibraryFolder,
  LibraryResource,
  LibraryStatePayload,
  RecentEntry,
  ResourceMetadata,
  ScanProgress,
  WhisperModel,
} from './src/core/types';
import { ensureDemoLibrary } from './server/demoSeed';
import { createIdleScanProgress, scanSingleFolder } from './server/scanner';
import { whisperRunner } from './server/whisper';

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), '.creative-toolkit-data');
const STATE_FILE = path.join(DATA_DIR, 'library-index.json');
const CACHE_DIR = path.join(DATA_DIR, 'preview-cache');
const DEMO_ROOT = path.resolve(process.cwd(), 'demo-library');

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

interface PersistedStore {
  folders: LibraryFolder[];
  resources: LibraryResource[];
  previewMap: Record<string, string>;
  favorites: string[];
  recent: RecentEntry[];
  settings: AppSettings;
}

function loadStore(): PersistedStore {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  if (fs.existsSync(STATE_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) as Partial<PersistedStore>;
      return {
        folders: Array.isArray(parsed.folders) ? parsed.folders : [],
        resources: Array.isArray(parsed.resources) ? parsed.resources : [],
        previewMap: parsed.previewMap && typeof parsed.previewMap === 'object' ? parsed.previewMap : {},
        favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
        recent: Array.isArray(parsed.recent) ? parsed.recent : [],
        settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
      };
    } catch {
      // Fallback to fresh store if corrupted
    }
  }
  return {
    folders: [],
    resources: [],
    previewMap: {},
    favorites: [],
    recent: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

function saveStore(store: PersistedStore): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify(store, null, 2), 'utf8');
}

function getCacheSizeBytes(): number {
  if (!fs.existsSync(CACHE_DIR)) return 0;
  let total = 0;
  for (const name of fs.readdirSync(CACHE_DIR)) {
    try {
      const stat = fs.statSync(path.join(CACHE_DIR, name));
      if (stat.isFile()) total += stat.size;
    } catch {
      // ignore
    }
  }
  return total;
}

function mimeForExt(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case '.wav': return 'audio/wav';
    case '.mp3': return 'audio/mpeg';
    case '.aiff':
    case '.aif': return 'audio/aiff';
    case '.m4a': return 'audio/mp4';
    case '.ogg': return 'audio/ogg';
    case '.flac': return 'audio/flac';
    case '.gif': return 'image/gif';
    case '.png': return 'image/png';
    case '.jpg':
    case '.jpeg': return 'image/jpeg';
    case '.webp': return 'image/webp';
    default: return 'application/octet-stream';
  }
}

async function startServer(): Promise<void> {
  ensureDemoLibrary(DEMO_ROOT);
  const store = loadStore();
  let scanProgress: ScanProgress = createIdleScanProgress();

  const buildPayload = (): LibraryStatePayload => ({
    folders: store.folders,
    resources: store.resources,
    favorites: store.favorites,
    recent: store.recent,
    settings: store.settings,
    scan: scanProgress,
    demoRootPath: DEMO_ROOT,
    cacheSizeBytes: getCacheSizeBytes(),
  });

  const runScan = (targetFolderId?: string): void => {
    const foldersToScan = store.folders.filter((f) => f.enabled && (!targetFolderId || f.id === targetFolderId));
    const scannedIds = new Set(foldersToScan.map((f) => f.id));

    scanProgress = {
      ...createIdleScanProgress(),
      scanning: true,
      phase: 'discovering',
      foldersTotal: foldersToScan.length,
      startedAt: new Date().toISOString(),
    };

    const allDiscovered: LibraryResource[] = [];
    const newPreviewMap: Record<string, string> = { ...store.previewMap };
    const errors: Array<{ path: string; message: string }> = [];

    for (const folder of foldersToScan) {
      scanProgress.phase = 'indexing';
      const outcome = scanSingleFolder(folder);
      folder.status = outcome.folderStatus;
      folder.lastError = outcome.lastError;
      folder.lastScannedAt = new Date().toISOString();
      allDiscovered.push(...outcome.resources);
      Object.assign(newPreviewMap, outcome.previewMap);
      errors.push(...outcome.errors);
      scanProgress.foldersScanned++;
      scanProgress.filesFound += outcome.resources.length;
      scanProgress.filesProcessed += outcome.resources.length;
    }

    const diff = diffLibraryIndex(store.resources, allDiscovered, scannedIds);
    store.resources = diff.resources;
    store.previewMap = newPreviewMap;
    store.settings.lastScanAt = new Date().toISOString();
    saveStore(store);

    scanProgress = {
      scanning: false,
      phase: errors.length > 0 && diff.resources.length === 0 ? 'error' : 'done',
      foldersTotal: foldersToScan.length,
      foldersScanned: foldersToScan.length,
      filesFound: allDiscovered.length,
      filesProcessed: allDiscovered.length,
      added: diff.added,
      updated: diff.updated,
      unchanged: diff.unchanged,
      moved: diff.moved,
      missing: diff.missing,
      errors,
      startedAt: scanProgress.startedAt,
      finishedAt: new Date().toISOString(),
    };
  };

  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/state', (_req, res) => {
    res.json(buildPayload());
  });

  app.post('/api/folders', (req, res) => {
    const rawPath = typeof req.body?.path === 'string' ? req.body.path.trim() : '';
    const role = (['presets', 'sfx', 'music', 'custom'].includes(req.body?.role) ? req.body.role : 'custom') as FolderRole;
    if (!rawPath) {
      res.status(400).json({ error: 'Folder path is required.' });
      return;
    }
    const resolved = path.resolve(rawPath);
    const existing = store.folders.find((f) => path.resolve(f.path) === resolved);
    if (existing) {
      res.json(buildPayload());
      return;
    }
    const label =
      typeof req.body?.label === 'string' && req.body.label.trim().length > 0
        ? req.body.label.trim()
        : path.basename(resolved) || resolved;

    const folder: LibraryFolder = {
      id: `fld-${crypto.randomBytes(5).toString('hex')}`,
      path: resolved,
      label,
      role,
      enabled: true,
      addedAt: new Date().toISOString(),
      lastScannedAt: null,
      status: fs.existsSync(resolved) ? 'ok' : 'missing',
      lastError: fs.existsSync(resolved) ? null : 'Directory not found',
    };
    store.folders.push(folder);
    saveStore(store);
    res.status(201).json(buildPayload());
  });

  app.post('/api/folders/demo', (_req, res) => {
    ensureDemoLibrary(DEMO_ROOT);
    const demoEntries: Array<{ sub: string; label: string; role: FolderRole }> = [
      { sub: 'presets', label: 'Demo Presets', role: 'presets' },
      { sub: 'sfx', label: 'Demo SFX', role: 'sfx' },
      { sub: 'music', label: 'Demo Music', role: 'music' },
    ];
    for (const item of demoEntries) {
      const targetPath = path.join(DEMO_ROOT, item.sub);
      if (!store.folders.some((f) => path.resolve(f.path) === path.resolve(targetPath))) {
        store.folders.push({
          id: `fld-demo-${item.role}`,
          path: targetPath,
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
    saveStore(store);
    runScan();
    res.json(buildPayload());
  });

  app.patch('/api/folders/:id', (req, res) => {
    const folder = store.folders.find((f) => f.id === req.params.id);
    if (!folder) {
      res.status(404).json({ error: 'Folder not found.' });
      return;
    }
    if (typeof req.body?.enabled === 'boolean') {
      folder.enabled = req.body.enabled;
    }
    saveStore(store);
    res.json(buildPayload());
  });

  app.delete('/api/folders/:id', (req, res) => {
    const folderId = req.params.id;
    store.folders = store.folders.filter((f) => f.id !== folderId);
    const removedIds = new Set(store.resources.filter((r) => r.folderId === folderId).map((r) => r.id));
    store.resources = store.resources.filter((r) => r.folderId !== folderId);
    for (const rid of removedIds) {
      delete store.previewMap[rid];
    }
    store.favorites = store.favorites.filter((fid) => !removedIds.has(fid));
    store.recent = store.recent.filter((entry) => !removedIds.has(entry.resourceId));
    saveStore(store);
    res.json(buildPayload());
  });

  app.post('/api/scan', (req, res) => {
    const folderId = typeof req.body?.folderId === 'string' ? req.body.folderId : undefined;
    runScan(folderId);
    res.json(buildPayload());
  });

  app.post('/api/favorites/toggle', (req, res) => {
    const resourceId = typeof req.body?.resourceId === 'string' ? req.body.resourceId : '';
    if (!resourceId) {
      res.status(400).json({ error: 'resourceId is required.' });
      return;
    }
    const idx = store.favorites.indexOf(resourceId);
    if (idx === -1) {
      store.favorites.unshift(resourceId);
    } else {
      store.favorites.splice(idx, 1);
    }
    saveStore(store);
    res.json({ favorites: store.favorites });
  });

  app.post('/api/recent', (req, res) => {
    const resourceId = typeof req.body?.resourceId === 'string' ? req.body.resourceId : '';
    const action = ['applied', 'imported', 'played'].includes(req.body?.action) ? req.body.action : 'applied';
    const host = ['after-effects', 'premiere-pro', 'standalone'].includes(req.body?.host) ? req.body.host : 'standalone';
    if (!resourceId) {
      res.status(400).json({ error: 'resourceId is required.' });
      return;
    }
    store.recent = [
      { resourceId, action, host, usedAt: new Date().toISOString() },
      ...store.recent.filter((item) => item.resourceId !== resourceId),
    ].slice(0, 60);
    saveStore(store);
    res.json({ recent: store.recent });
  });

  app.delete('/api/recent', (_req, res) => {
    store.recent = [];
    saveStore(store);
    res.json({ recent: store.recent });
  });

  app.patch('/api/settings', (req, res) => {
    const patch = req.body as Partial<AppSettings>;
    if (patch.language === 'ru' || patch.language === 'en') store.settings.language = patch.language;
    if (typeof patch.onboardingCompleted === 'boolean') store.settings.onboardingCompleted = patch.onboardingCompleted;
    if (typeof patch.animationsEnabled === 'boolean') store.settings.animationsEnabled = patch.animationsEnabled;
    if (typeof patch.gifAutoplay === 'boolean') store.settings.gifAutoplay = patch.gifAutoplay;
    if (typeof patch.gifMaxSizeMb === 'number' && Number.isFinite(patch.gifMaxSizeMb)) {
      store.settings.gifMaxSizeMb = Math.max(1, Math.min(100, patch.gifMaxSizeMb));
    }
    if (typeof patch.previewCacheLimitMb === 'number' && Number.isFinite(patch.previewCacheLimitMb)) {
      store.settings.previewCacheLimitMb = Math.max(16, Math.min(2048, patch.previewCacheLimitMb));
    }
    if (['tiny', 'base', 'small', 'medium', 'large-v3'].includes(patch.whisperModel ?? '')) {
      store.settings.whisperModel = patch.whisperModel as WhisperModel;
    }
    if (['auto', 'cpu', 'cuda', 'mps'].includes(patch.whisperDevice ?? '')) {
      store.settings.whisperDevice = patch.whisperDevice as AppSettings['whisperDevice'];
    }
    if (typeof patch.whisperLanguage === 'string' && patch.whisperLanguage.length <= 8) {
      store.settings.whisperLanguage = patch.whisperLanguage;
    }
    saveStore(store);
    res.json({ settings: store.settings });
  });

  app.post('/api/settings/reset', (req, res) => {
    const resetWelcome = Boolean(req.body?.resetWelcome);
    store.settings = {
      ...DEFAULT_SETTINGS,
      onboardingCompleted: resetWelcome ? false : store.settings.onboardingCompleted,
      lastScanAt: store.settings.lastScanAt,
    };
    saveStore(store);
    res.json({ settings: store.settings });
  });

  app.put('/api/resources/:id/metadata', (req, res) => {
    const resource = store.resources.find((r) => r.id === req.params.id);
    if (!resource) {
      res.status(404).json({ error: 'Resource not found.' });
      return;
    }
    const folder = store.folders.find((f) => f.id === resource.folderId);
    if (!folder) {
      res.status(400).json({ error: 'Linked folder not found.' });
      return;
    }
    const resolvedDir = path.dirname(path.resolve(resource.filePath));
    const sidecarPath = path.join(resolvedDir, `${resource.baseName}.json`);
    if (!isPathInsideBase(sidecarPath, path.resolve(folder.path), path.sep)) {
      res.status(403).json({ error: 'Target metadata path is outside linked folder.' });
      return;
    }
    const body = (req.body ?? {}) as ResourceMetadata;
    const cleanMeta: ResourceMetadata = {
      name: typeof body.name === 'string' && body.name.trim() ? body.name.trim() : resource.name,
      author: typeof body.author === 'string' && body.author.trim() ? body.author.trim() : undefined,
      description: typeof body.description === 'string' && body.description.trim() ? body.description.trim() : undefined,
      category: typeof body.category === 'string' && body.category.trim() ? body.category.trim() : resource.category,
      application: body.application ?? resource.application,
      format: resource.format,
      tags: Array.isArray(body.tags) ? body.tags.filter((t) => typeof t === 'string' && t.trim()) : resource.tags,
      bpm: typeof body.bpm === 'number' && body.bpm > 0 ? Math.round(body.bpm) : undefined,
      genre: typeof body.genre === 'string' && body.genre.trim() ? body.genre.trim() : undefined,
    };
    fs.writeFileSync(sidecarPath, JSON.stringify(cleanMeta, null, 2), 'utf8');
    runScan(folder.id);
    res.json(buildPayload());
  });

  app.post('/api/cache/clear', (_req, res) => {
    if (fs.existsSync(CACHE_DIR)) {
      for (const name of fs.readdirSync(CACHE_DIR)) {
        try {
          fs.rmSync(path.join(CACHE_DIR, name), { recursive: true, force: true });
        } catch {
          // ignore
        }
      }
    }
    res.json({ cacheSizeBytes: getCacheSizeBytes() });
  });

  // Safe confined media streaming (audio range requests + previews)
  app.get('/api/media/:id/:kind', (req, res) => {
    const resource = store.resources.find((r) => r.id === req.params.id);
    if (!resource) {
      res.status(404).end();
      return;
    }
    const folder = store.folders.find((f) => f.id === resource.folderId);
    if (!folder) {
      res.status(403).end();
      return;
    }
    const targetPath = req.params.kind === 'preview' ? store.previewMap[resource.id] : resource.filePath;
    if (!targetPath) {
      res.status(404).end();
      return;
    }
    const resolvedTarget = path.resolve(targetPath);
    const resolvedBase = path.resolve(folder.path);
    if (!isPathInsideBase(resolvedTarget, resolvedBase, path.sep) || !fs.existsSync(resolvedTarget)) {
      res.status(403).end();
      return;
    }

    const stat = fs.statSync(resolvedTarget);
    const mime = mimeForExt(resolvedTarget);
    const range = req.headers.range;

    if (range && req.params.kind === 'audio') {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
      if (Number.isNaN(start) || start >= stat.size || end >= stat.size || start > end) {
        res.status(416).setHeader('Content-Range', `bytes */${stat.size}`).end();
        return;
      }
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${stat.size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1,
        'Content-Type': mime,
      });
      fs.createReadStream(resolvedTarget, { start, end }).pipe(res);
      return;
    }

    res.setHeader('Content-Type', mime);
    res.setHeader('Content-Length', stat.size);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    fs.createReadStream(resolvedTarget).pipe(res);
  });

  app.get('/api/whisper/status', async (_req, res) => {
    const status = await whisperRunner.detectAvailability();
    res.json(status);
  });

  app.get('/api/whisper/job', (_req, res) => {
    res.json(whisperRunner.getJobState());
  });

  app.post('/api/whisper/start', async (req, res) => {
    try {
      const mediaPath = typeof req.body?.mediaPath === 'string' ? req.body.mediaPath.trim() : '';
      if (!mediaPath) {
        res.status(400).json({ error: 'Media file path is required.' });
        return;
      }
      const state = await whisperRunner.startJob({
        mediaPath,
        model: (req.body?.model || 'small') as WhisperModel,
        language: typeof req.body?.language === 'string' ? req.body.language : 'auto',
        device: typeof req.body?.device === 'string' ? req.body.device : 'auto',
      });
      res.json(state);
    } catch (err) {
      res.status(400).json({ error: String(err) });
    }
  });

  app.post('/api/whisper/cancel', (_req, res) => {
    res.json(whisperRunner.cancel());
  });

  // Vite dev middleware or production static files
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Creative Toolkit server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Creative Toolkit server:', err);
  process.exit(1);
});
