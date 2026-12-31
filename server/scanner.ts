import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  AUDIO_EXTENSIONS,
  PREVIEW_IMAGE_EXTENSIONS,
  detectResourceType,
  getBaseName,
  getExtension,
  mergeMetadataWithFile,
} from '../src/core/library';
import { isPathInsideBase } from '../src/core/storage';
import type { LibraryFolder, LibraryResource, ResourceMetadata, ScanProgress } from '../src/core/types';

export function readWavDurationSec(filePath: string): number | null {
  try {
    const ext = getExtension(filePath);
    if (ext !== 'wav') return null;
    const fd = fs.openSync(filePath, 'r');
    try {
      const header = Buffer.alloc(64);
      const read = fs.readSync(fd, header, 0, 64, 0);
      if (read < 44) return null;
      if (header.toString('ascii', 0, 4) !== 'RIFF' || header.toString('ascii', 8, 12) !== 'WAVE') {
        return null;
      }
      const byteRate = header.readUInt32LE(28);
      if (!byteRate || byteRate <= 0) return null;
      const stats = fs.fstatSync(fd);
      const dataSize = Math.max(0, stats.size - 44);
      return Number((dataSize / byteRate).toFixed(2));
    } finally {
      fs.closeSync(fd);
    }
  } catch {
    return null;
  }
}

function makeStableId(filePath: string): string {
  return crypto.createHash('sha1').update(filePath).digest('hex').slice(0, 16);
}

function safeReadJson(filePath: string): ResourceMetadata | null {
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as ResourceMetadata;
    }
    return null;
  } catch {
    return null;
  }
}

function findMatchingPreview(
  dirPath: string,
  baseName: string,
  folderRoot: string,
  metaPreview?: string
): { filePath: string; kind: 'gif' | 'image'; sizeBytes: number } | null {
  const candidates: string[] = [];
  if (metaPreview && typeof metaPreview === 'string' && !metaPreview.startsWith('http')) {
    candidates.push(path.resolve(dirPath, metaPreview));
  }
  for (const ext of ['gif', 'webp', 'png', 'jpg', 'jpeg']) {
    candidates.push(path.join(dirPath, `${baseName}.${ext}`));
    candidates.push(path.join(dirPath, `${baseName}_preview.${ext}`));
  }

  for (const candidate of candidates) {
    const resolved = path.resolve(candidate);
    if (!isPathInsideBase(resolved, path.resolve(folderRoot), path.sep)) continue;
    if (!PREVIEW_IMAGE_EXTENSIONS.has(getExtension(resolved))) continue;
    try {
      const stat = fs.statSync(resolved);
      if (stat.isFile()) {
        const ext = getExtension(resolved);
        return {
          filePath: resolved,
          kind: ext === 'gif' ? 'gif' : 'image',
          sizeBytes: stat.size,
        };
      }
    } catch {
      // Ignore unreadable candidate
    }
  }
  return null;
}

export interface FolderScanOutcome {
  resources: LibraryResource[];
  previewMap: Record<string, string>;
  errors: Array<{ path: string; message: string }>;
  folderStatus: 'ok' | 'missing' | 'error';
  lastError: string | null;
}

export function scanSingleFolder(folder: LibraryFolder): FolderScanOutcome {
  const resolvedRoot = path.resolve(folder.path);
  const errors: Array<{ path: string; message: string }> = [];
  const resources: LibraryResource[] = [];
  const previewMap: Record<string, string> = {};

  if (!fs.existsSync(resolvedRoot)) {
    return {
      resources,
      previewMap,
      errors: [{ path: folder.path, message: 'Directory does not exist or is unreachable.' }],
      folderStatus: 'missing',
      lastError: 'Directory not found',
    };
  }

  let rootStat: fs.Stats;
  try {
    rootStat = fs.statSync(resolvedRoot);
  } catch (err) {
    return {
      resources,
      previewMap,
      errors: [{ path: folder.path, message: String(err) }],
      folderStatus: 'error',
      lastError: String(err),
    };
  }

  if (!rootStat.isDirectory()) {
    return {
      resources,
      previewMap,
      errors: [{ path: folder.path, message: 'Configured path is not a directory.' }],
      folderStatus: 'error',
      lastError: 'Not a directory',
    };
  }

  const stack: string[] = [resolvedRoot];
  const visitedDirs = new Set<string>();

  while (stack.length > 0) {
    const currentDir = stack.pop()!;
    if (visitedDirs.has(currentDir)) continue;
    visitedDirs.add(currentDir);

    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(currentDir, { withFileTypes: true });
    } catch (err) {
      errors.push({ path: currentDir, message: `Unable to read folder: ${String(err)}` });
      continue;
    }

    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const fullPath = path.join(currentDir, entry.name);

      if (entry.isDirectory()) {
        stack.push(fullPath);
        continue;
      }
      if (!entry.isFile()) continue;

      const ext = getExtension(entry.name);
      const relativePath = path.relative(resolvedRoot, fullPath);
      const type = detectResourceType(ext, relativePath, folder.role);
      if (!type) continue;

      try {
        const stat = fs.statSync(fullPath);
        const baseName = getBaseName(entry.name);
        const sidecarPath = path.join(currentDir, `${baseName}.json`);
        const metadata = fs.existsSync(sidecarPath) ? safeReadJson(sidecarPath) : null;
        const preview = findMatchingPreview(currentDir, baseName, resolvedRoot, metadata?.preview);
        const id = makeStableId(fullPath);

        if (preview) {
          previewMap[id] = preview.filePath;
        }

        const isAudio = AUDIO_EXTENSIONS.has(ext);
        const durationSec = isAudio ? readWavDurationSec(fullPath) : null;

        const resource = mergeMetadataWithFile({
          id,
          folderId: folder.id,
          filePath: fullPath,
          relativePath,
          fileName: entry.name,
          sizeBytes: stat.size,
          mtimeMs: Math.round(stat.mtimeMs),
          folderRole: folder.role,
          metadata,
          metadataPath: metadata ? sidecarPath : null,
          previewUrl: preview ? `/api/media/${id}/preview` : null,
          previewKind: preview ? preview.kind : 'none',
          previewSizeBytes: preview ? preview.sizeBytes : null,
          audioUrl: isAudio ? `/api/media/${id}/audio` : null,
          durationSec,
        });
        resources.push(resource);
      } catch (err) {
        errors.push({ path: fullPath, message: `Failed to index file: ${String(err)}` });
      }
    }
  }

  return {
    resources,
    previewMap,
    errors,
    folderStatus: 'ok',
    lastError: null,
  };
}

export function createIdleScanProgress(): ScanProgress {
  return {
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
}
