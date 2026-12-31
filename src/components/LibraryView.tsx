import { useState } from 'react';
import { AlertCircle, FolderPlus, Loader2, Power, RefreshCw, Trash2 } from 'lucide-react';
import { getTranslations } from '../core/i18n';
import { formatRelativeDate } from '../core/storage';
import { hasCepNodeBackend, pickLocalFolder } from '../services/localCepBackend';
import type { FolderRole, Language, LibraryFolder, LibraryResource, ScanProgress } from '../core/types';

interface LibraryViewProps {
  language: Language;
  folders: LibraryFolder[];
  resources: LibraryResource[];
  scan: ScanProgress;
  demoRootPath: string;
  onAddFolder: (path: string, role: FolderRole) => Promise<void>;
  onConnectDemo: () => Promise<void>;
  onToggleFolder: (id: string, enabled: boolean) => Promise<void>;
  onRemoveFolder: (id: string) => Promise<void>;
  onScan: (folderId?: string) => Promise<void>;
}

export function LibraryView({
  language,
  folders,
  resources,
  scan,
  demoRootPath,
  onAddFolder,
  onConnectDemo,
  onToggleFolder,
  onRemoveFolder,
  onScan,
}: LibraryViewProps) {
  const t = getTranslations(language);
  const [pathInput, setPathInput] = useState('');
  const [role, setRole] = useState<FolderRole>('presets');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const missingOrMoved = resources.filter((r) => r.status === 'missing' || r.status === 'moved');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pathInput.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await onAddFolder(pathInput.trim(), role);
      setPathInput('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRescan = async (folderId?: string) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await onScan(folderId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 ct-animate-fade-up">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-white">{t.library.title}</h1>
          <p className="mt-1 text-sm text-zinc-400">{t.library.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => handleRescan()}
          disabled={busy || scan.scanning || folders.length === 0}
          className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-violet-500 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          {busy || scan.scanning ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{t.library.rescanAll}</span>
        </button>
      </div>

      {/* Summary metrics */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        <div className="rounded-xl border border-[#242035] bg-[#13111C] p-4">
          <span className="block text-xs text-zinc-400">{t.library.totalIndexed}</span>
          <span className="mt-1 block font-mono text-2xl font-semibold tabular-nums text-white">{resources.length}</span>
        </div>
        <div className="rounded-xl border border-[#242035] bg-[#13111C] p-4">
          <span className="block text-xs text-zinc-400">{language === 'ru' ? 'Подключено папок' : 'Linked folders'}</span>
          <span className="mt-1 block font-mono text-2xl font-semibold tabular-nums text-white">{folders.length}</span>
        </div>
        <div className="rounded-xl border border-[#242035] bg-[#13111C] p-4">
          <span className="block text-xs text-zinc-400">{t.library.missingMoved}</span>
          <span className={`mt-1 block font-mono text-2xl font-semibold tabular-nums ${missingOrMoved.length > 0 ? 'text-amber-300' : 'text-white'}`}>
            {missingOrMoved.length}
          </span>
        </div>
        <div className="rounded-xl border border-[#242035] bg-[#13111C] p-4">
          <span className="block text-xs text-zinc-400">{language === 'ru' ? 'Ошибки сканирования' : 'Scan errors'}</span>
          <span className={`mt-1 block font-mono text-2xl font-semibold tabular-nums ${scan.errors.length > 0 ? 'text-rose-300' : 'text-white'}`}>
            {scan.errors.length}
          </span>
        </div>
      </div>

      {/* Connect new folder */}
      <form onSubmit={handleAdd} className="rounded-xl border border-[#242035] bg-[#13111C] p-5 space-y-3">
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <input
            type="text"
            value={pathInput}
            onChange={(e) => setPathInput(e.target.value)}
            placeholder="D:/Editing/Presets"
            aria-label="Folder path"
            className="flex-1 rounded-lg border border-[#2D2842] bg-[#0B0A10] px-3.5 py-2.5 font-mono text-xs text-white placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none"
          />
          {hasCepNodeBackend() && (
            <button
              type="button"
              onClick={() => {
                const chosen = pickLocalFolder(t.library.addFolder);
                if (chosen) setPathInput(chosen);
              }}
              className="rounded-lg border border-[#342E4E] bg-[#191626] px-3.5 py-2.5 text-sm font-medium text-zinc-100 hover:border-violet-500/50 whitespace-nowrap shrink-0"
            >
              {language === 'ru' ? 'Обзор...' : 'Browse...'}
            </button>
          )}
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as FolderRole)}
            aria-label="Folder type"
            className="rounded-lg border border-[#2D2842] bg-[#0B0A10] px-3 py-2.5 text-sm text-zinc-100 focus:border-violet-500 focus:outline-none"
          >
            <option value="presets">Presets</option>
            <option value="sfx">SFX</option>
            <option value="music">Music</option>
            <option value="custom">Mixed / Custom</option>
          </select>
          <button
            type="submit"
            disabled={busy || !pathInput.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-violet-500 disabled:opacity-50 whitespace-nowrap"
          >
            <FolderPlus className="h-4 w-4" aria-hidden="true" />
            <span>{t.library.addFolder}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
          <button
            type="button"
            onClick={onConnectDemo}
            className="font-medium text-violet-300 underline decoration-violet-500/40 underline-offset-4 hover:text-violet-200"
          >
            {t.wizard.addSample}
          </button>
          <span className="font-mono text-[11px] text-zinc-500 truncate max-w-sm" title={demoRootPath}>
            {demoRootPath}
          </span>
        </div>

        {errorMsg && (
          <div className="flex items-start gap-2 rounded-lg bg-rose-500/10 p-3 text-xs text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}
      </form>

      {/* Folder table */}
      <div className="overflow-hidden rounded-xl border border-[#242035] bg-[#13111C] divide-y divide-[#201C30]">
        {folders.length === 0 ? (
          <p className="p-8 text-center text-sm text-zinc-500">{t.wizard.noFoldersYet}</p>
        ) : (
          folders.map((folder) => {
            const count = resources.filter((r) => r.folderId === folder.id && r.status !== 'missing').length;
            return (
              <div key={folder.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:flex-nowrap">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className={`font-medium text-sm ${folder.enabled ? 'text-white' : 'text-zinc-500 line-through'}`}>
                      {folder.label}
                    </span>
                    <span className="text-zinc-500" aria-hidden="true">·</span>
                    <span className="text-xs text-violet-300">
                      {folder.role === 'sfx' ? 'SFX' : folder.role === 'presets' ? 'Presets' : folder.role === 'music' ? 'Music' : 'Custom'}
                    </span>
                    <span className="text-zinc-500" aria-hidden="true">·</span>
                    <span className="font-mono text-xs tabular-nums text-zinc-400">{count}</span>
                  </div>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-zinc-500" title={folder.path}>
                    {folder.path}
                  </p>
                  <p className="mt-0.5 text-[11px] text-zinc-500">
                    {formatRelativeDate(folder.lastScannedAt, language)}
                    {folder.status !== 'ok' && ` · ${folder.lastError ?? folder.status}`}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleRescan(folder.id)}
                    disabled={busy || !folder.enabled}
                    aria-label={`${t.library.rescanFolder} ${folder.label}`}
                    className="rounded-lg border border-[#2C2740] px-2.5 py-1.5 text-xs text-zinc-200 hover:border-violet-500/40 disabled:opacity-40"
                  >
                    {t.library.rescanFolder}
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFolder(folder.id, !folder.enabled)}
                    aria-label={folder.enabled ? `${t.library.disable} ${folder.label}` : `${t.library.enable} ${folder.label}`}
                    className={`rounded-lg p-1.5 transition-colors ${
                      folder.enabled ? 'text-violet-300 hover:bg-[#221E34]' : 'text-zinc-500 hover:bg-[#221E34]'
                    }`}
                  >
                    <Power className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveFolder(folder.id)}
                    aria-label={`${t.library.remove} ${folder.label}`}
                    className="rounded-lg p-1.5 text-zinc-500 hover:bg-rose-500/10 hover:text-rose-300"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Moved / missing notice */}
      {missingOrMoved.length > 0 && (
        <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-4">
          <h3 className="text-sm font-medium text-amber-200">{t.library.missingMoved}</h3>
          <ul className="mt-2 space-y-1 text-xs font-mono text-zinc-300">
            {missingOrMoved.slice(0, 10).map((item) => (
              <li key={item.id} className="truncate">
                [{item.status}] {item.filePath}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
