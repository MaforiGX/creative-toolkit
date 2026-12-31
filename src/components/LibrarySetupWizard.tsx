import { useState } from 'react';
import { AlertCircle, CheckCircle2, FolderPlus, Loader2, Play, Trash2 } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { getTranslations } from '../core/i18n';
import { hasCepNodeBackend, pickLocalFolder } from '../services/localCepBackend';
import type { FolderRole, Language, LibraryFolder, ScanProgress } from '../core/types';

interface LibrarySetupWizardProps {
  language: Language;
  folders: LibraryFolder[];
  scan: ScanProgress;
  demoRootPath: string;
  onAddFolder: (path: string, role: FolderRole) => Promise<void>;
  onRemoveFolder: (id: string) => Promise<void>;
  onConnectDemo: () => Promise<void>;
  onStartScan: () => Promise<void>;
  onComplete: () => Promise<void>;
}

const ROLE_ORDER: FolderRole[] = ['presets', 'sfx', 'music', 'custom'];
const ROLE_SHORT_LABELS: Record<FolderRole, string> = {
  presets: 'Presets',
  sfx: 'SFX',
  music: 'Music',
  custom: 'Custom',
};

function formatFolderCount(count: number, lang: Language): string {
  if (lang === 'en') return `${count} linked`;
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} папка`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return `${count} папки`;
  return `${count} папок`;
}

export function LibrarySetupWizard({
  language,
  folders,
  scan,
  demoRootPath,
  onAddFolder,
  onRemoveFolder,
  onConnectDemo,
  onStartScan,
  onComplete,
}: LibrarySetupWizardProps) {
  const t = getTranslations(language);
  const [activeRole, setActiveRole] = useState<FolderRole>('presets');
  const [pathInput, setPathInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const roleLabels: Record<FolderRole, string> = {
    presets: t.wizard.stepPresets,
    sfx: t.wizard.stepSfx,
    music: t.wizard.stepMusic,
    custom: t.wizard.stepCustom,
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = pathInput.trim();
    if (!trimmed) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      await onAddFolder(trimmed, activeRole);
      setPathInput('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleConnectDemo = async () => {
    setErrorMsg(null);
    setBusy(true);
    try {
      await onConnectDemo();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleScan = async () => {
    setErrorMsg(null);
    setBusy(true);
    try {
      await onStartScan();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const scanFinished = scan.phase === 'done' || scan.phase === 'error';

  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center bg-[#0B0A10] px-4 py-10 text-[#F1EFFA]">
      <div className="w-full max-w-2xl ct-animate-fade-up">
        <div className="mb-8 flex items-center gap-3.5">
          <BrandLogo size={38} />
          <div>
            <h1 className="font-display text-2xl font-semibold text-white">{t.wizard.title}</h1>
            <p className="text-sm text-zinc-400">{t.wizard.subtitle}</p>
          </div>
        </div>

        {/* Category selector tabs */}
        <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-xl bg-[#13111C] p-1.5 sm:grid-cols-4 border border-[#242035]">
          {ROLE_ORDER.map((role) => {
            const count = folders.filter((f) => f.role === role).length;
            const active = activeRole === role;
            return (
              <button
                key={role}
                type="button"
                onClick={() => setActiveRole(role)}
                className={`rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors whitespace-nowrap truncate ${
                  active
                    ? 'bg-violet-600/20 text-violet-100 ring-1 ring-violet-500/40'
                    : 'text-zinc-400 hover:bg-[#1C1829] hover:text-zinc-200'
                }`}
              >
                <span className="block truncate">{roleLabels[role]}</span>
                <span className="mt-0.5 block font-mono text-[11px] tabular-nums text-zinc-500">
                  {formatFolderCount(count, language)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Add path form */}
        <form onSubmit={handleAdd} className="rounded-xl border border-[#262238] bg-[#13111C] p-5">
          <label htmlFor="wizard-folder-path" className="block text-sm font-medium text-zinc-200">
            {roleLabels[activeRole]}
          </label>
          <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
            <input
              id="wizard-folder-path"
              type="text"
              value={pathInput}
              onChange={(e) => setPathInput(e.target.value)}
              placeholder={t.wizard.pathPlaceholder}
              className="flex-1 rounded-lg border border-[#2D2842] bg-[#0B0A10] px-3.5 py-2.5 font-mono text-xs text-white placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none"
            />
            {hasCepNodeBackend() && (
              <button
                type="button"
                onClick={() => {
                  const chosen = pickLocalFolder(roleLabels[activeRole]);
                  if (chosen) setPathInput(chosen);
                }}
                className="rounded-lg border border-[#342E4E] bg-[#191626] px-3.5 py-2.5 text-sm font-medium text-zinc-100 transition-colors hover:border-violet-500/50 whitespace-nowrap shrink-0"
              >
                {language === 'ru' ? 'Обзор...' : 'Browse...'}
              </button>
            )}
            <button
              type="submit"
              disabled={busy || !pathInput.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <FolderPlus className="h-4 w-4" aria-hidden="true" />
              <span>{t.wizard.addFolder}</span>
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
            <button
              type="button"
              onClick={handleConnectDemo}
              disabled={busy}
              className="font-medium text-violet-300 underline decoration-violet-500/40 underline-offset-4 transition-colors hover:text-violet-200 disabled:opacity-50"
            >
              {t.wizard.addSample}
            </button>
            <span className="truncate font-mono text-[11px] text-zinc-500 max-w-xs" title={demoRootPath}>
              {demoRootPath}
            </span>
          </div>

          {errorMsg && (
            <div className="mt-3 flex items-start gap-2 rounded-lg bg-rose-500/10 p-3 text-xs text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}
        </form>

        {/* Linked folder list */}
        <div className="mt-5 rounded-xl border border-[#262238] bg-[#13111C] p-5">
          <div className="mb-3 flex items-center justify-between text-xs text-zinc-400">
            <span className="font-medium text-zinc-200">
              {language === 'ru' ? 'Подключённые папки' : 'Selected folders'} ({folders.length})
            </span>
            <span>{language === 'ru' ? 'Сканирование вложенных папок включено' : 'Recursive scan enabled'}</span>
          </div>

          {folders.length === 0 ? (
            <p className="py-6 text-center text-sm text-zinc-500">{t.wizard.noFoldersYet}</p>
          ) : (
            <ul className="divide-y divide-[#221E33]">
              {folders.map((folder) => (
                <li key={folder.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-zinc-100">
                      <span className="truncate font-medium">{folder.label}</span>
                      <span className="text-zinc-500" aria-hidden="true">·</span>
                      <span className="text-xs text-violet-300">{ROLE_SHORT_LABELS[folder.role]}</span>
                    </div>
                    <p className="truncate font-mono text-[11px] text-zinc-500" title={folder.path}>
                      {folder.path}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveFolder(folder.id)}
                    aria-label={`Remove ${folder.label}`}
                    className="rounded-lg p-2 text-zinc-500 transition-colors hover:bg-rose-500/10 hover:text-rose-300"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {/* Scan progress & metrics */}
          {(busy || scan.scanning || scanFinished) && (
            <div className="mt-4 border-t border-[#221E33] pt-4">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 text-zinc-200">
                  {scan.scanning || busy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-violet-400" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
                  )}
                  <span>{scan.scanning || busy ? t.wizard.scanning : language === 'ru' ? 'Индексация завершена' : 'Indexing complete'}</span>
                </span>
                <span className="font-mono tabular-nums text-zinc-400">
                  {scan.filesProcessed} / {scan.filesFound}
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#221E33]">
                {scan.scanning || busy ? (
                  <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-violet-600 to-purple-300 ct-indeterminate" />
                ) : (
                  <div className="h-full w-full rounded-full bg-gradient-to-r from-violet-600 to-violet-400" />
                )}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-zinc-400 font-mono tabular-nums">
                <span>{t.wizard.foundLabel}: <strong className="text-zinc-100">{scan.filesFound}</strong></span>
                <span>{t.wizard.processedLabel}: <strong className="text-zinc-100">{scan.filesProcessed}</strong></span>
                <span>{t.wizard.errorsLabel}: <strong className={scan.errors.length > 0 ? 'text-rose-300' : 'text-zinc-100'}>{scan.errors.length}</strong></span>
              </div>
              {scan.errors.length > 0 && (
                <ul className="mt-2 space-y-1 text-xs text-rose-300">
                  {scan.errors.slice(0, 3).map((e, idx) => (
                    <li key={idx} className="truncate font-mono">{e.path}: {e.message}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onComplete}
            className="rounded-lg px-4 py-2.5 text-sm font-medium text-zinc-400 transition-colors hover:text-white whitespace-nowrap"
          >
            {t.wizard.skipStep}
          </button>

          <div className="flex items-center gap-2.5">
            {folders.length > 0 && (
              <button
                type="button"
                onClick={handleScan}
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-lg border border-[#342E4E] bg-[#191626] px-4 py-2.5 text-sm font-medium text-zinc-100 transition-colors hover:border-violet-500/50 hover:bg-[#221D34] disabled:opacity-50 whitespace-nowrap"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.wizard.startScan}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onComplete}
              className="rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-500 whitespace-nowrap"
            >
              {t.wizard.finish}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
