import type {
  AppSettings,
  FolderRole,
  LibraryStatePayload,
  RecentEntry,
  ResourceMetadata,
  WhisperAvailability,
  WhisperJobState,
  WhisperModel,
} from '../core/types';

async function jsonRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data;
}

export function fetchLibraryState(): Promise<LibraryStatePayload> {
  return jsonRequest<LibraryStatePayload>('/api/state');
}

export function addLibraryFolder(payload: {
  path: string;
  label?: string;
  role: FolderRole;
}): Promise<LibraryStatePayload> {
  return jsonRequest<LibraryStatePayload>('/api/folders', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function connectDemoLibrary(): Promise<LibraryStatePayload> {
  return jsonRequest<LibraryStatePayload>('/api/folders/demo', {
    method: 'POST',
  });
}

export function toggleLibraryFolder(id: string, enabled: boolean): Promise<LibraryStatePayload> {
  return jsonRequest<LibraryStatePayload>(`/api/folders/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ enabled }),
  });
}

export function removeLibraryFolder(id: string): Promise<LibraryStatePayload> {
  return jsonRequest<LibraryStatePayload>(`/api/folders/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function triggerLibraryScan(folderId?: string): Promise<LibraryStatePayload> {
  return jsonRequest<LibraryStatePayload>('/api/scan', {
    method: 'POST',
    body: JSON.stringify(folderId ? { folderId } : {}),
  });
}

export function toggleFavorite(resourceId: string): Promise<{ favorites: string[] }> {
  return jsonRequest<{ favorites: string[] }>('/api/favorites/toggle', {
    method: 'POST',
    body: JSON.stringify({ resourceId }),
  });
}

export function recordRecent(entry: Omit<RecentEntry, 'usedAt'>): Promise<{ recent: RecentEntry[] }> {
  return jsonRequest<{ recent: RecentEntry[] }>('/api/recent', {
    method: 'POST',
    body: JSON.stringify(entry),
  });
}

export function clearRecent(): Promise<{ recent: RecentEntry[] }> {
  return jsonRequest<{ recent: RecentEntry[] }>('/api/recent', {
    method: 'DELETE',
  });
}

export function updateSettings(patch: Partial<AppSettings>): Promise<{ settings: AppSettings }> {
  return jsonRequest<{ settings: AppSettings }>('/api/settings', {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

export function resetSettings(resetWelcome = false): Promise<{ settings: AppSettings }> {
  return jsonRequest<{ settings: AppSettings }>('/api/settings/reset', {
    method: 'POST',
    body: JSON.stringify({ resetWelcome }),
  });
}

export function saveResourceMetadata(resourceId: string, metadata: ResourceMetadata): Promise<LibraryStatePayload> {
  return jsonRequest<LibraryStatePayload>(`/api/resources/${encodeURIComponent(resourceId)}/metadata`, {
    method: 'PUT',
    body: JSON.stringify(metadata),
  });
}

export function clearPreviewCache(): Promise<{ cacheSizeBytes: number }> {
  return jsonRequest<{ cacheSizeBytes: number }>('/api/cache/clear', {
    method: 'POST',
  });
}

export function fetchWhisperStatus(): Promise<WhisperAvailability> {
  return jsonRequest<WhisperAvailability>('/api/whisper/status');
}

export function fetchWhisperJob(): Promise<WhisperJobState> {
  return jsonRequest<WhisperJobState>('/api/whisper/job');
}

export function startWhisperJob(payload: {
  mediaPath: string;
  model: WhisperModel;
  language: string;
  device: string;
}): Promise<WhisperJobState> {
  return jsonRequest<WhisperJobState>('/api/whisper/start', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function cancelWhisperJob(): Promise<WhisperJobState> {
  return jsonRequest<WhisperJobState>('/api/whisper/cancel', {
    method: 'POST',
  });
}
