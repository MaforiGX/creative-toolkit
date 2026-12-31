/**
 * Preview Manager: lightweight in-memory LRU cache tracker for GIF/image previews.
 * Ensures offscreen previews release references cleanly and respects max GIF size limits.
 */

interface CacheEntry {
  url: string;
  sizeBytes: number;
  lastAccess: number;
}

class PreviewCacheManager {
  private entries = new Map<string, CacheEntry>();
  private limitBytes = 64 * 1024 * 1024;

  setLimitMb(limitMb: number): void {
    const safe = Math.max(8, Math.min(1024, Number.isFinite(limitMb) ? limitMb : 64));
    this.limitBytes = safe * 1024 * 1024;
    this.evictIfNeeded();
  }

  touch(url: string, sizeBytes = 0): void {
    this.entries.set(url, { url, sizeBytes, lastAccess: Date.now() });
    this.evictIfNeeded();
  }

  release(url: string): void {
    this.entries.delete(url);
  }

  clear(): void {
    this.entries.clear();
  }

  getUsedBytes(): number {
    let total = 0;
    for (const entry of this.entries.values()) {
      total += entry.sizeBytes;
    }
    return total;
  }

  isWithinGifLimit(sizeBytes: number | null | undefined, maxMb: number): boolean {
    if (typeof sizeBytes !== 'number' || !Number.isFinite(sizeBytes)) return true;
    return sizeBytes <= Math.max(1, maxMb) * 1024 * 1024;
  }

  private evictIfNeeded(): void {
    while (this.getUsedBytes() > this.limitBytes && this.entries.size > 0) {
      let oldestKey: string | null = null;
      let oldestTime = Infinity;
      for (const [key, entry] of this.entries.entries()) {
        if (entry.lastAccess < oldestTime) {
          oldestTime = entry.lastAccess;
          oldestKey = key;
        }
      }
      if (!oldestKey) break;
      this.entries.delete(oldestKey);
    }
  }
}

export const previewManager = new PreviewCacheManager();
